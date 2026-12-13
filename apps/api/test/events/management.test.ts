import { Types } from 'mongoose';
import { eventFields, startBackend, today } from '../support/backend';

let backend: Awaited<ReturnType<typeof startBackend>>;
let id: string;
const { availableSeats, ...details } = eventFields;

beforeAll(async () => {
  backend = await startBackend();
}, 600000);

beforeEach(async () => {
  backend.setTime(today);
  await backend.connection.collection('events').deleteMany({});
  id = (await backend.event()).id;
});

afterAll(async () => {
  await backend?.stop();
});

function update(eventId = id, authorization = backend.admin) {
  return backend.app
    .put(`/api/events/${eventId}`)
    .set('Authorization', authorization);
}

function addSeats(eventId = id, authorization = backend.admin) {
  return backend.app
    .post(`/api/events/${eventId}/add-seats`)
    .set('Authorization', authorization);
}

test('updates details and reschedules while leaving inventory untouched', async () => {
  const updateFields = {
    ...details,
    code: ' music-updated ',
    ticketPriceMinor: 0,
    startsAt: '2035-05-04T12:00:00Z',
  };
  const response = await update().send(updateFields).expect(200);
  expect(response.body.event).toMatchObject({
    ...updateFields,
    id,
    code: 'MUSIC-UPDATED',
    availableSeats,
    startsAt: '2035-05-04T12:00:00.000Z',
  });
  await update()
    .send({ ...details, availableSeats: 0 })
    .expect(400);
  expect(
    await backend.connection
      .collection('events')
      .findOne({ code: 'MUSIC-UPDATED' }),
  ).toMatchObject({ availableSeats });
});

test('rejects duplicate normalized codes and edits with an invalid reschedule', async () => {
  await backend.event({ code: 'EXISTING' });
  await update()
    .send({ ...details, code: ' existing ' })
    .expect(409);
  await update()
    .send({ ...details, startsAt: today })
    .expect(409);
  backend.setTime(eventFields.startsAt);
  await update()
    .send({ ...details, startsAt: '2035-05-05T12:00:00Z' })
    .expect(409);
  const stored = await backend.connection
    .collection('events')
    .findOne({ code: details.code });
  expect(stored).toMatchObject({
    startsAt: new Date(eventFields.startsAt),
    availableSeats,
  });
});

test('requires an administrator and validates event IDs for each operation', async () => {
  await backend.app.put(`/api/events/${id}`).send(details).expect(401);
  await backend.app
    .post(`/api/events/${id}/add-seats`)
    .send({ seats: 1 })
    .expect(401);
  await update(id, backend.customer).send(details).expect(403);
  await addSeats(id, backend.customer).send({ seats: 1 }).expect(403);
  await update('invalid').send(details).expect(400);
  await addSeats('invalid').send({ seats: 1 }).expect(400);
  const missing = new Types.ObjectId().toHexString();
  await update(missing).send(details).expect(404);
  await addSeats(missing).send({ seats: 1 }).expect(404);
});

test.each([0, -1, 1.5, '1', undefined, Number.MAX_SAFE_INTEGER + 1])(
  'rejects a non-positive or unsafe integer count: %j',
  async (seats) => {
    await addSeats().send({ seats }).expect(400);
    expect(
      await backend.connection
        .collection('events')
        .findOne({ code: details.code }),
    ).toMatchObject({ availableSeats });
  },
);

test('concurrent valid additions both apply without losing seats, and an overflow is rejected', async () => {
  await Promise.all([
    addSeats().send({ seats: 2 }).expect(200),
    addSeats().send({ seats: 3 }).expect(200),
  ]);
  await addSeats().send({ seats: Number.MAX_SAFE_INTEGER }).expect(409);
  const response = await backend.app
    .get('/api/events')
    .set('Authorization', backend.admin)
    .expect(200);
  expect(response.body.events[0]).toMatchObject({
    id,
    availableSeats: availableSeats + 5,
  });
});

test('an addition cannot consume the numeric capacity needed to restore booked seats', async () => {
  const response = await backend.app
    .post(`/api/events/${id}/book`)
    .set('Authorization', backend.customer)
    .send({ tickets: 1 })
    .expect(201);

  await addSeats()
    .send({ seats: Number.MAX_SAFE_INTEGER - 4 })
    .expect(409);
  await addSeats()
    .send({ seats: Number.MAX_SAFE_INTEGER - 5 })
    .expect(200);
  await backend.app
    .post(`/api/bookings/${response.body.booking.id}/cancel`)
    .set('Authorization', backend.customer)
    .expect(200);
  expect(
    await backend.connection
      .collection('events')
      .findOne({ code: details.code }),
  ).toMatchObject({ availableSeats: Number.MAX_SAFE_INTEGER });
});
