import { eventFields, startBackend, today } from '../support/backend';

let backend: Awaited<ReturnType<typeof startBackend>>;

beforeAll(async () => {
  backend = await startBackend();
}, 600000);

afterAll(async () => {
  await backend?.stop();
});

const path = '/api/bookings/me';

test('requires authentication and returns an empty array without bookings', async () => {
  await backend.app.get(path).expect(401);
  await backend.app
    .get(path)
    .set('Authorization', backend.admin)
    .expect(200, { bookings: [] });
});

test('lists only the caller’s bookings in newest-first order with current event details and original prices', async () => {
  const event = await backend.event();
  const bookingPath = `/api/events/${event.id}/book`;
  const original = await backend.app
    .post(bookingPath)
    .set('Authorization', backend.customer)
    .send({ tickets: 2 })
    .expect(201);

  const { code, venue, category } = eventFields;
  const updated = await backend.app
    .put(`/api/events/${event.id}`)
    .set('Authorization', backend.admin)
    .send({
      code,
      venue,
      category,
      name: 'Rescheduled show',
      startsAt: '2035-05-03T12:00:00Z',
      ticketPriceMinor: 31000,
    })
    .expect(200);

  backend.setTime('2035-05-01T12:01:00Z');
  const later = await backend.app
    .post(bookingPath)
    .set('Authorization', backend.customer)
    .send({ tickets: 1 })
    .expect(201);
  const others = await backend.app
    .post(bookingPath)
    .set('Authorization', backend.other)
    .send({ tickets: 1 })
    .expect(201);

  backend.setTime('2035-05-03T12:01:00Z');
  const eventView = { ...updated.body.event, availableSeats: 1 };
  const mine = await backend.app
    .get(path)
    .set('Authorization', backend.customer)
    .expect(200);
  expect(mine.body).toEqual({
    bookings: [
      { ...later.body.booking, event: eventView },
      {
        ...original.body.booking,
        unitPriceMinor: 25000,
        totalPriceMinor: 50000,
        bookedAt: today,
        event: eventView,
      },
    ],
  });
  await backend.app
    .get(path)
    .set('Authorization', backend.other)
    .expect(200, {
      bookings: [{ ...others.body.booking, event: eventView }],
    });
});
