import { Types } from 'mongoose';
import { eventFields, startBackend, today } from '../support/backend';

let backend: Awaited<ReturnType<typeof startBackend>>;
let eventId: string;
let bookingId: string;

beforeAll(async () => {
  backend = await startBackend();
}, 600000);

beforeEach(async () => {
  backend.setTime(today);
  await backend.connection.collection('bookings').deleteMany({});
  await backend.connection.collection('events').deleteMany({});
  eventId = (await backend.event()).id;
  const response = await backend.app
    .post(`/api/events/${eventId}/book`)
    .set('Authorization', backend.customer)
    .send({ tickets: 2 })
    .expect(201);
  bookingId = response.body.booking.id;
});

afterAll(async () => {
  await backend?.stop();
});

function cancel(authorization = backend.customer, id = bookingId) {
  return backend.app
    .post(`/api/bookings/${id}/cancel`)
    .set('Authorization', authorization);
}

async function expectState(status: string, seats: number) {
  expect(
    await backend.connection
      .collection('bookings')
      .findOne({ _id: new Types.ObjectId(bookingId) }),
  ).toMatchObject({ status });
  expect(
    await backend.connection
      .collection('events')
      .findOne({ _id: new Types.ObjectId(eventId) }),
  ).toMatchObject({ availableSeats: seats });
}

test('the owner can cancel just before start, restore exactly two seats, and see cancelled history', async () => {
  const cancelledAt = '2035-05-02T11:59:59.999Z';
  backend.setTime(cancelledAt);
  const response = await cancel().expect(200);
  expect(response.body.booking).toMatchObject({
    id: bookingId,
    status: 'cancelled',
    cancelledAt,
    tickets: 2,
    totalPriceMinor: 50000,
  });
  await expectState('cancelled', 5);
  expect(
    await backend.connection.collection('bookings').findOne(),
  ).toMatchObject({ cancelledAt: new Date(cancelledAt) });
  const history = await backend.app
    .get('/api/bookings/me')
    .set('Authorization', backend.customer)
    .expect(200);
  expect(history.body.bookings[0]).toMatchObject({
    id: bookingId,
    status: 'cancelled',
    event: { id: eventId, availableSeats: 5 },
  });
});

test('rejects missing authentication, non-owners including admins, and invalid or missing IDs', async () => {
  await backend.app.post(`/api/bookings/${bookingId}/cancel`).expect(401);
  await cancel(backend.other).expect(404, { error: 'Booking not found' });
  await cancel(backend.admin).expect(404, { error: 'Booking not found' });
  await cancel(backend.customer, 'invalid').expect(400);
  await cancel(backend.customer, new Types.ObjectId().toHexString()).expect(
    404,
  );
  await expectState('confirmed', 3);
});

test.each([eventFields.startsAt, '2035-05-02T12:00:00.001Z'])(
  'rejects a cancellation at or after the start: %s',
  async (time) => {
    backend.setTime(time);
    await cancel().expect(409, { error: 'Event has already started' });
    await expectState('confirmed', 3);
  },
);

test('a repeat cancellation changes neither inventory nor cancellation time', async () => {
  await cancel().expect(200);
  backend.setTime('2035-05-01T12:01:00Z');
  await cancel().expect(409, { error: 'Booking is already cancelled' });
  await expectState('cancelled', 5);
  expect(
    await backend.connection.collection('bookings').findOne(),
  ).toMatchObject({ cancelledAt: new Date(today) });
});

test('overlapping cancellations restore the seats only once', async () => {
  const responses = await Promise.all([cancel(), cancel()]);
  expect(responses.map(({ status }) => status).sort()).toEqual([200, 409]);
  await expectState('cancelled', 5);
});

test('rolls back the status change if MongoDB rejects the seat restoration', async () => {
  const db = backend.connection.db;
  if (!db) throw new Error('The test database did not start');
  await db.command({
    collMod: 'events',
    validator: { $jsonSchema: { required: ['fixtureMarker'] } },
  });
  try {
    await cancel().expect(500, { error: 'Internal server error' });
    await expectState('confirmed', 3);
    expect(
      await backend.connection.collection('bookings').findOne(),
    ).not.toHaveProperty('cancelledAt');
  } finally {
    await db.command({ collMod: 'events', validator: {} });
  }
});
