import { eventFields, startBackend, today } from '../support/backend';

let backend: Awaited<ReturnType<typeof startBackend>>;

beforeAll(async () => {
  backend = await startBackend();
}, 600000);

beforeEach(async () => {
  await backend.connection.collection('events').deleteMany({});
  backend.setTime(today);
});

afterAll(async () => {
  await backend?.stop();
});

test('admins create normalized, uniquely identified events with UTC timestamps', async () => {
  const event = await backend.event({
    code: ' music-01 ',
    startsAt: '2035-05-02T17:30:00+05:30',
  });
  const second = await backend.event({
    code: 'MUSIC-02',
    availableSeats: 0,
    ticketPriceMinor: 0,
  });
  expect(event).toEqual({
    id: expect.stringMatching(/^[a-f0-9]{24}$/),
    ...eventFields,
  });
  expect(second.id).not.toBe(event.id);
  expect(await backend.connection.collection('events').indexes()).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ key: { code: 1 }, unique: true }),
    ]),
  );
});

test('rejects anonymous and customer event creation', async () => {
  await backend.app.post('/api/events').send(eventFields).expect(401);
  await backend.app
    .post('/api/events')
    .set('Authorization', backend.customer)
    .send(eventFields)
    .expect(403);
  expect(await backend.connection.collection('events').countDocuments()).toBe(
    0,
  );
});

test.each([
  { code: '' },
  { name: '' },
  { venue: '' },
  { category: '' },
  { startsAt: '2035-05-02T12:00:00' },
  { startsAt: '2035-02-30T12:00:00Z' },
  { ticketPriceMinor: 2.5 },
  { ticketPriceMinor: -1 },
  { availableSeats: '2' },
  { availableSeats: -1 },
])('rejects invalid event fields: %j', async (fields) => {
  await backend.app
    .post('/api/events')
    .set('Authorization', backend.admin)
    .send({ ...eventFields, ...fields })
    .expect(400);
  expect(await backend.connection.collection('events').countDocuments()).toBe(
    0,
  );
});

test('rejects a normalized duplicate event code even when creates overlap', async () => {
  const results = await Promise.all(
    ['music-01', ' MUSIC-01 '].map((code) =>
      backend.app
        .post('/api/events')
        .set('Authorization', backend.admin)
        .send({ ...eventFields, code }),
    ),
  );
  expect(results.map(({ status }) => status).sort()).toEqual([201, 409]);
  expect(await backend.connection.collection('events').countDocuments()).toBe(
    1,
  );
});

test('lists upcoming events only for authenticated users in start time and ID order', async () => {
  await backend.app.get('/api/events').expect(401);
  await backend.app
    .get('/api/events')
    .set('Authorization', backend.customer)
    .expect(200, { events: [] });
  await backend.event({ code: 'PAST', startsAt: '2035-05-01T11:59:59.999Z' });
  await backend.event({ code: 'NOW', startsAt: today });
  const latest = await backend.event({
    code: 'LATE',
    startsAt: '2035-05-03T12:00:00Z',
  });
  const first = await backend.event();
  const second = await backend.event({ code: 'TIE' });
  await backend.app
    .get('/api/events')
    .set('Authorization', backend.customer)
    .expect(200, {
      events: [first, second, latest],
    });
});
