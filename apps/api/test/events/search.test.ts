import { startBackend, today } from '../support/backend';

let backend: Awaited<ReturnType<typeof startBackend>>;

beforeAll(async () => {
  backend = await startBackend();
  await backend.event({ code: 'LIVE', name: 'Evening Music (Live).*' });
  await backend.event({
    code: 'FEST',
    name: 'Music Festival',
    venue: 'Garden',
    category: 'Music Festival',
    startsAt: '2035-05-03T12:00:00Z',
    ticketPriceMinor: 5000,
  });
  await backend.event({
    code: 'TALK',
    name: 'Design Talk',
    category: 'Talk',
    startsAt: '2035-05-04T12:00:00Z',
    ticketPriceMinor: 40000,
  });
  await backend.event({
    code: 'STARTED',
    name: 'Evening Music (Live).*',
    startsAt: today,
  });
}, 600000);

afterAll(async () => {
  await backend?.stop();
});

const path = '/api/events/search';
const liveTime = '2035-05-02T12:00:00Z';

test.each([
  [{ name: 'mUsIc' }, ['LIVE', 'FEST']],
  [{ name: '(Live).*' }, ['LIVE']],
  [{ name: '.*' }, ['LIVE']],
  [{ venue: 'hall' }, ['LIVE', 'TALK']],
  [{ category: 'mUsIc' }, ['LIVE']],
  [{ from: liveTime, to: liveTime }, ['LIVE']],
  [{ minPriceMinor: '25000', maxPriceMinor: '25000' }, ['LIVE']],
  [
    {
      name: 'music',
      venue: 'city',
      category: 'music',
      from: liveTime,
      to: liveTime,
      minPriceMinor: '25000',
      maxPriceMinor: '25000',
    },
    ['LIVE'],
  ],
  [{ name: 'music', category: 'Talk' }, []],
] as const)(
  'combines literal filters and returns upcoming matches: %j',
  async (query, codes) => {
    const response = await backend.app
      .get(path)
      .set('Authorization', backend.customer)
      .query(query)
      .expect(200);
    expect(
      response.body.events.map((event: { code: string }) => event.code),
    ).toEqual(codes);
  },
);

test.each([
  { from: '2035-05-03T12:00:00Z', to: liveTime },
  { minPriceMinor: '3', maxPriceMinor: '2' },
  { from: '2035-05-02' },
  { minPriceMinor: '1.5' },
  { maxPriceMinor: '9007199254740992' },
  { name: ['a', 'b'] },
])('rejects invalid filters: %j', async (query) => {
  await backend.app
    .get(path)
    .set('Authorization', backend.customer)
    .query(query)
    .expect(400);
});

test('requires authentication', async () => {
  await backend.app.get(path).expect(401);
});
