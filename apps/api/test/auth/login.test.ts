import { randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app';
import { readEnvironment } from '../../src/config/env';
import { startTestDatabase } from '../support/test-database';

const jwtSecret = randomBytes(32).toString('hex');
const email = 'customer@example.test';
const password = 'fixture passphrase';
let database: Awaited<ReturnType<typeof startTestDatabase>>;
let app: ReturnType<typeof createApp>;
let user: { id: string; email: string; role: string };

beforeAll(async () => {
  database = await startTestDatabase();
  app = createApp({ connection: database.connection, jwtSecret });
  const registered = await request(app)
    .post('/api/auth/register')
    .send({ email, password })
    .expect(201);
  user = registered.body.user;
}, 600000);

afterAll(async () => {
  await database?.stop();
});

test('signs a 15-minute bearer token for normalized valid credentials', async () => {
  const response = await request(app)
    .post('/api/auth/login')
    .send({ email: '  CUSTOMER@Example.test ', password })
    .expect(200);

  const token: string = response.body.token;
  expect(response.body).toEqual({
    token,
    tokenType: 'Bearer',
    expiresIn: 900,
    user,
  });
  const payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
  expect(typeof payload).toBe('object');
  if (typeof payload === 'string') throw new Error('Expected JWT claims');
  expect(payload).toEqual({
    sub: user.id,
    iat: expect.any(Number),
    exp: expect.any(Number),
  });
  expect(payload.exp! - payload.iat!).toBe(900);
});

test('rejects invalid login input', async () => {
  await request(app)
    .post('/api/auth/login')
    .send({ email: 'invalid', password: 123 })
    .expect(400);
});

test('returns the same failure for an incorrect password and an unknown account', async () => {
  const responses = await Promise.all([
    request(app)
      .post('/api/auth/login')
      .send({ email, password: 'incorrect fixture password' }),
    request(app)
      .post('/api/auth/login')
      .send({ email: 'unknown@example.test', password }),
  ]);

  for (const response of responses) {
    expect(response.status).toBe(401);
    expect(response.body).toEqual({ error: 'Invalid email or password' });
  }
});

test('requires a signing secret of at least 32 UTF-8 bytes in the environment', () => {
  const environment = { MONGODB_URI: 'mongodb://127.0.0.1:1/test' };
  expect(() => readEnvironment(environment)).toThrow('JWT_SECRET');
  expect(() =>
    readEnvironment({ ...environment, JWT_SECRET: 'short' }),
  ).toThrow('JWT_SECRET');
  expect(
    readEnvironment({ ...environment, JWT_SECRET: jwtSecret }),
  ).toMatchObject({
    JWT_SECRET: jwtSecret,
  });
});
