import { randomBytes } from 'node:crypto';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { requireAuthentication } from '../../src/auth/authentication';
import { requireAdmin } from '../../src/auth/authorization';
import { hashPassword } from '../../src/auth/credentials';
import { getUsers } from '../../src/auth/user';
import { startTestDatabase } from '../support/test-database';

const jwtSecret = randomBytes(32).toString('hex');
let database: Awaited<ReturnType<typeof startTestDatabase>>;
let app: ReturnType<typeof express>;
let adminToken: string;
let customerToken: string;

beforeAll(async () => {
  database = await startTestDatabase();
  const users = getUsers(database.connection);
  await users.init();
  const passwordHash = await hashPassword('fixture passphrase');
  const admin = await users.create({
    emailNormalized: 'admin@example.test',
    passwordHash,
    role: 'admin',
  });
  const customer = await users.create({
    emailNormalized: 'customer@example.test',
    passwordHash,
    role: 'customer',
  });
  adminToken = jwt.sign({ sub: admin.id }, jwtSecret, { expiresIn: 60 });
  customerToken = jwt.sign({ sub: customer.id, role: 'admin' }, jwtSecret, {
    expiresIn: 60,
  });

  app = express();
  app.get(
    '/fixture',
    requireAuthentication(users, jwtSecret),
    requireAdmin,
    (_req, res) => {
      res.sendStatus(204);
    },
  );
  app.get('/without-authentication', requireAdmin, (_req, res) =>
    res.sendStatus(204),
  );
}, 600000);

afterAll(async () => {
  await database?.stop();
});

test('allows the administrator through the composed guard', async () => {
  await request(app)
    .get('/fixture')
    .set('Authorization', `Bearer ${adminToken}`)
    .expect(204);
});

test('rejects a customer even if the token claims administrator privileges', async () => {
  await request(app)
    .get('/fixture')
    .set('Authorization', `Bearer ${customerToken}`)
    .expect(403, { error: 'Administrator access required' });
});

test('rejects an unauthenticated request even if the admin guard is mounted alone', async () => {
  await request(app).get('/without-authentication').expect(401);
});
