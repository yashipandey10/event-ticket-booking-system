import { randomBytes } from 'node:crypto';
import express from 'express';
import jwt from 'jsonwebtoken';
import { Types } from 'mongoose';
import request from 'supertest';
import { createApp } from '../../src/app';
import { requireAuthentication } from '../../src/auth/authentication';
import { getUsers } from '../../src/auth/user';
import { startTestDatabase } from '../support/test-database';

const jwtSecret = randomBytes(32).toString('hex');
const credentials = {
  email: 'customer@example.test',
  password: 'fixture passphrase',
};
let database: Awaited<ReturnType<typeof startTestDatabase>>;
let fixture: ReturnType<typeof express>;
let userId: string;
let loginToken: string;

beforeAll(async () => {
  database = await startTestDatabase();
  const { connection } = database;
  const app = createApp({ connection, jwtSecret });
  const registered = await request(app)
    .post('/api/auth/register')
    .send(credentials)
    .expect(201);
  userId = registered.body.user.id;
  const login = await request(app)
    .post('/api/auth/login')
    .send(credentials)
    .expect(200);
  loginToken = login.body.token;

  fixture = express();
  fixture.get(
    '/fixture',
    requireAuthentication(getUsers(connection), jwtSecret),
    (req, res) => {
      res.json({ user: req.auth });
    },
  );
}, 600000);

afterAll(async () => {
  await database?.stop();
});

test('attaches only the database identity and resolves changes to the role', async () => {
  const storedUser = { id: userId, email: credentials.email, role: 'customer' };
  const authorization = `bEaReR ${loginToken}`;
  await request(fixture)
    .get('/fixture')
    .set('Authorization', authorization)
    .expect(200, {
      user: storedUser,
    });

  await getUsers(database.connection).updateOne(
    { _id: userId },
    { role: 'admin' },
  );
  await request(fixture)
    .get('/fixture')
    .set('Authorization', authorization)
    .expect(200, {
      user: { ...storedUser, role: 'admin' },
    });
});

test('rejects an absent Authorization header', async () => {
  await request(fixture)
    .get('/fixture')
    .expect('WWW-Authenticate', 'Bearer')
    .expect(401);
});

test.each<[string, () => string]>([
  ['non-bearer scheme', () => 'Basic dGVzdA=='],
  ['missing token value', () => 'Bearer'],
  ['malformed token', () => 'Bearer not-a-jwt'],
  [
    'invalid signature',
    () =>
      `Bearer ${jwt.sign({ sub: userId }, randomBytes(32), { expiresIn: 60 })}`,
  ],
  [
    'expired token',
    () => `Bearer ${jwt.sign({ sub: userId }, jwtSecret, { expiresIn: -60 })}`,
  ],
  ['missing expiry', () => `Bearer ${jwt.sign({ sub: userId }, jwtSecret)}`],
  [
    'invalid subject',
    () =>
      `Bearer ${jwt.sign({ sub: 'invalid-id' }, jwtSecret, { expiresIn: 60 })}`,
  ],
  [
    'unknown user',
    () =>
      `Bearer ${jwt.sign({ sub: new Types.ObjectId().toHexString() }, jwtSecret, { expiresIn: 60 })}`,
  ],
  [
    'unexpected algorithm',
    () =>
      `Bearer ${jwt.sign({ sub: userId }, jwtSecret, { algorithm: 'HS384', expiresIn: 60 })}`,
  ],
])('rejects a %s', async (_reason, getHeader) => {
  await request(fixture)
    .get('/fixture')
    .set('Authorization', getHeader())
    .expect(401);
});
