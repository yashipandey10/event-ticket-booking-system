import { Types } from 'mongoose';
import { startBackend } from '../support/backend';

let backend: Awaited<ReturnType<typeof startBackend>>;
let eventId: string;

beforeAll(async () => {
  backend = await startBackend();
}, 600000);

beforeEach(async () => {
  await backend.connection.collection('bookings').deleteMany({});
  await backend.connection.collection('events').deleteMany({});
  eventId = (await backend.event()).id;
});

afterAll(async () => {
  await backend?.stop();
});

function remove(authorization = backend.admin, id = eventId) {
  return backend.app
    .delete(`/api/events/${id}`)
    .set('Authorization', authorization);
}

function reserve() {
  return backend.app
    .post(`/api/events/${eventId}/book`)
    .set('Authorization', backend.customer)
    .send({ tickets: 1 });
}

test('deletes an unbooked event and permits reuse of its code', async () => {
  const response = await remove().expect(204);
  expect(response.text).toBe('');
  expect(await backend.connection.collection('events').countDocuments()).toBe(
    0,
  );
  expect((await backend.event()).id).not.toBe(eventId);
});

test('requires an administrator and validates the event ID', async () => {
  await backend.app.delete(`/api/events/${eventId}`).expect(401);
  await remove(backend.customer).expect(403);
  await remove(backend.admin, 'invalid').expect(400);
  await remove(backend.admin, new Types.ObjectId().toHexString()).expect(404, {
    error: 'Event not found',
  });
  expect(await backend.connection.collection('events').countDocuments()).toBe(
    1,
  );
});

test('rejects deletion with confirmed and cancelled booking history', async () => {
  const response = await reserve().expect(201);
  await remove().expect(409, { error: 'Event has booking history' });
  await backend.app
    .post(`/api/bookings/${response.body.booking.id}/cancel`)
    .set('Authorization', backend.customer)
    .expect(200);
  await remove().expect(409, { error: 'Event has booking history' });
  expect(await backend.connection.collection('events').countDocuments()).toBe(
    1,
  );
  expect(
    await backend.connection.collection('bookings').findOne(),
  ).toMatchObject({ status: 'cancelled' });
});

test('an overlapping reservation and deletion cannot leave an orphan booking', async () => {
  const [booking, deletion] = await Promise.all([reserve(), remove()]);
  const events = await backend.connection.collection('events').countDocuments();
  const bookings = await backend.connection
    .collection('bookings')
    .countDocuments();
  expect([
    { statuses: [201, 409], events: 1, bookings: 1 },
    { statuses: [404, 204], events: 0, bookings: 0 },
  ]).toContainEqual({
    statuses: [booking.status, deletion.status],
    events,
    bookings,
  });
});
