import { randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { createApp } from '../../src/app';
import { startTestDatabase } from '../support/test-database';

const password = 'fixture passphrase';
let database: Awaited<ReturnType<typeof startTestDatabase>>;
let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  database = await startTestDatabase();
  app = createApp({
    connection: database.connection,
    jwtSecret: randomBytes(32).toString('hex'),
  });
}, 600000);

afterEach(async () => {
  await database.connection.collection('users').deleteMany({});
});

afterAll(async () => {
  await database?.stop();
});

test('registers a normalized customer and stores only a bcrypt hash', async () => {
  const response = await request(app)
    .post('/api/auth/register')
    .send({ email: '  Customer@Example.test  ', password })
    .expect(201);

  const users = database.connection.collection('users');
  const stored = await users.findOne({
    emailNormalized: 'customer@example.test',
  });
  expect(stored).toMatchObject({ role: 'customer' });
  expect(stored).not.toHaveProperty('password');
  await expect(bcrypt.compare(password, stored?.passwordHash)).resolves.toBe(
    true,
  );
  expect(response.body).toEqual({
    user: {
      id: stored?._id.toString(),
      email: 'customer@example.test',
      role: 'customer',
    },
  });
});

test.each([
  { email: 'invalid', password },
  { email: 'customer@example.test' },
  { email: 'customer@example.test', password: 'short' },
  { email: 'customer@example.test', password: 'é'.repeat(37) },
  { email: 'customer@example.test', password, role: 'admin' },
])(
  'rejects invalid input or a submitted role without creating a user (%#)',
  async (body) => {
    await request(app).post('/api/auth/register').send(body).expect(400);
    expect(await database.connection.collection('users').countDocuments()).toBe(
      0,
    );
  },
);

test('rejects malformed JSON with a safe JSON error', async () => {
  await request(app)
    .post('/api/auth/register')
    .type('json')
    .send('{"email":')
    .expect(400, { error: 'Invalid JSON request body' });
});

test('rejects an oversized request as a client error without echoing the body', async () => {
  await request(app)
    .post('/api/auth/register')
    .send({ email: 'customer@example.test', password: 'a'.repeat(110 * 1024) })
    .expect(413, { error: 'Request body is too large' });
  expect(await database.connection.collection('users').countDocuments()).toBe(
    0,
  );
});

test('the unique email index permits exactly one concurrent registration', async () => {
  const responses = await Promise.all(
    [' Customer@example.test ', 'CUSTOMER@example.test'].map((email) =>
      request(app).post('/api/auth/register').send({ email, password }),
    ),
  );

  expect(responses.map(({ status }) => status).sort()).toEqual([201, 409]);
  expect(responses.find(({ status }) => status === 409)?.body).toEqual({
    error: 'Email is already registered',
  });

  const users = database.connection.collection('users');
  expect(await users.countDocuments()).toBe(1);
  expect(await users.indexes()).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ key: { emailNormalized: 1 }, unique: true }),
    ]),
  );
});
