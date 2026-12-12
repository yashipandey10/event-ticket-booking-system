import { startTestDatabase } from '../support/test-database';

let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;

beforeAll(async () => {
  database = await startTestDatabase();
}, 600000);

afterAll(async () => {
  await database?.stop();
});

test('the isolated replica set commits and rolls back writes across collections', async () => {
  if (!database) {
    throw new Error('The test replica set did not start');
  }

  const { connection } = database;
  const counters = connection.collection('fixture_counters');
  const records = connection.collection('fixture_records');
  await counters.insertOne({ value: 0 });
  await records.createIndex({ label: 1 });

  await connection.transaction(async (session) => {
    await counters.updateOne({}, { $inc: { value: 1 } }, { session });
    await records.insertOne({ label: 'committed' }, { session });
  });

  await expect(
    connection.transaction(async (session) => {
      await counters.updateOne({}, { $inc: { value: 1 } }, { session });
      await records.insertOne({ label: 'rolled back' }, { session });
      throw new Error('abort fixture transaction');
    }),
  ).rejects.toThrow('abort fixture transaction');

  expect(await counters.findOne()).toMatchObject({ value: 1 });
  expect(await records.find({}).toArray()).toEqual([
    expect.objectContaining({ label: 'committed' }),
  ]);
});
