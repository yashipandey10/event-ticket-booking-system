import { Types } from 'mongoose';
import { eventFields, startBackend, today } from '../support/backend';

let backend: Awaited<ReturnType<typeof startBackend>>;
let id: string;

beforeAll(async () => {
  backend = await startBackend();
}, 600000);

beforeEach(async () => {
  backend.setTime(today);
  await backend.connection.collection('bookings').deleteMany({});
  await backend.connection.collection('events').deleteMany({});
  id = (await backend.event()).id;
});

afterAll(async () => {
  await backend?.stop();
});

function book(
  tickets: unknown,
  authorization = backend.customer,
  eventId = id,
) {
  return backend.app
    .post(`/api/events/${eventId}/book`)
    .set('Authorization', authorization)
    .send({ tickets });
}

async function expectInventory(
  eventId: string,
  seats: number,
  bookings: number,
) {
  expect(
    await backend.connection
      .collection('events')
      .findOne({ _id: new Types.ObjectId(eventId) }),
  ).toMatchObject({ availableSeats: seats });
  expect(await backend.connection.collection('bookings').countDocuments()).toBe(
    bookings,
  );
}

test('reserves exactly the remaining seats and stores a confirmed price snapshot', async () => {
  const response = await book(5).expect(201);
  expect(response.body.booking).toEqual({
    id: expect.stringMatching(/^[a-f0-9]{24}$/),
    userId: backend.customerId,
    eventId: id,
    tickets: 5,
    unitPriceMinor: eventFields.ticketPriceMinor,
    totalPriceMinor: 5 * eventFields.ticketPriceMinor,
    bookedAt: today,
    status: 'confirmed',
  });
  expect(
    await backend.connection.collection('bookings').findOne(),
  ).toMatchObject({
    userId: new Types.ObjectId(backend.customerId),
    eventId: new Types.ObjectId(id),
    tickets: 5,
    unitPriceMinor: eventFields.ticketPriceMinor,
    totalPriceMinor: 5 * eventFields.ticketPriceMinor,
    bookedAt: new Date(today),
    status: 'confirmed',
  });
  await book(1).expect(409, { error: 'Not enough seats available' });
  await expectInventory(id, 0, 1);
});

test.each([0, -1, 1.5, '1', undefined, Number.MAX_SAFE_INTEGER + 1])(
  'does not change inventory for invalid quantities: %j',
  async (tickets) => {
    await book(tickets).expect(400);
    await expectInventory(id, 5, 0);
  },
);

test('rejects unauthenticated, invalid ID, missing event, and insufficient seat requests', async () => {
  await backend.app
    .post(`/api/events/${id}/book`)
    .send({ tickets: 1 })
    .expect(401);
  await book(1, backend.customer, 'invalid').expect(400);
  await book(1, backend.customer, new Types.ObjectId().toHexString()).expect(
    404,
  );
  await book(6).expect(409, { error: 'Not enough seats available' });
  await expectInventory(id, 5, 0);
});

test('can book just before the start but not at or after it', async () => {
  backend.setTime('2035-05-02T11:59:59.999Z');
  await book(1).expect(201);
  backend.setTime(eventFields.startsAt);
  await book(1).expect(409, { error: 'Event has already started' });
  backend.setTime('2035-05-02T12:00:00.001Z');
  await book(1).expect(409, { error: 'Event has already started' });
  await expectInventory(id, 4, 1);
});

test('overlapping bookings cannot overbook the event', async () => {
  const responses = await Promise.all([book(3), book(3, backend.other)]);
  expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
  await expectInventory(id, 2, 1);
  expect(
    await backend.connection.collection('bookings').findOne(),
  ).toMatchObject({ tickets: 3, status: 'confirmed' });
});

test('rolls back the seat write when MongoDB rejects the booking insert', async () => {
  await book(1).expect(201);
  const db = backend.connection.db;
  if (!db) throw new Error('The test database did not start');
  await db.command({
    collMod: 'bookings',
    validator: { $jsonSchema: { required: ['fixtureMarker'] } },
  });
  try {
    await book(2).expect(500, { error: 'Internal server error' });
    await expectInventory(id, 4, 1);
  } finally {
    await db.command({ collMod: 'bookings', validator: {} });
  }
});

test('rolls back on total price overflow', async () => {
  const event = await backend.event({
    code: 'HIGH-PRICE',
    ticketPriceMinor: Number.MAX_SAFE_INTEGER,
  });
  await book(2, backend.customer, event.id).expect(409);
  await expectInventory(event.id, 5, 0);
});
