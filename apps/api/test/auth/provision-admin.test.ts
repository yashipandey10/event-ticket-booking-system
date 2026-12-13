import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import request from 'supertest';
import { createApp } from '../../src/app';
import { getUsers } from '../../src/auth/user';
import { startTestDatabase } from '../support/test-database';

let database: Awaited<ReturnType<typeof startTestDatabase>>;
const password = 'fixture admin passphrase';
const jwtSecret = randomBytes(32).toString('hex');

function runProvisioner(input: string) {
  return new Promise<{ status: number | null; stdout: string; stderr: string }>(
    (resolve, reject) => {
      const child = spawn(
        process.execPath,
        ['--import', 'tsx', 'src/scripts/provision-admin.ts'],
        {
          env: { ...process.env, MONGODB_URI: database.uri, JWT_SECRET: '' },
          stdio: ['pipe', 'pipe', 'pipe'],
          timeout: 15000,
        },
      );

      let stdout = '';
      let stderr = '';
      child.stdout.setEncoding('utf8').on('data', (part) => {
        stdout += part;
      });
      child.stderr.setEncoding('utf8').on('data', (part) => {
        stderr += part;
      });
      child.once('error', reject);
      child.once('close', (status) => resolve({ status, stdout, stderr }));
      child.stdin.once('error', reject);
      child.stdin.end(input);
    },
  );
}

beforeAll(async () => {
  database = await startTestDatabase();
}, 600000);

afterAll(async () => {
  await database?.stop();
});

test('provisions a normalized administrator who can log in', async () => {
  const result = await runProvisioner(
    JSON.stringify({ email: ' ADMIN@example.test ', password }),
  );
  expect(result).toEqual({
    status: 0,
    stdout: expect.stringContaining('Administrator created'),
    stderr: '',
  });
  expect(result.stdout).not.toContain(password);

  const stored = await getUsers(database.connection)
    .findOne({ emailNormalized: 'admin@example.test' })
    .select('+passwordHash')
    .exec();
  expect(stored?.role).toBe('admin');
  await expect(
    bcrypt.compare(password, stored?.passwordHash ?? ''),
  ).resolves.toBe(true);

  const app = createApp({ connection: database.connection, jwtSecret });
  const response = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@example.test', password })
    .expect(200);
  expect(response.body.user).toEqual({
    id: stored?.id,
    email: 'admin@example.test',
    role: 'admin',
  });
});

test('fails without promoting an existing customer or replacing their hash', async () => {
  const app = createApp({ connection: database.connection, jwtSecret });
  const email = 'customer@example.test';
  const users = getUsers(database.connection);
  await request(app)
    .post('/api/auth/register')
    .send({ email, password: 'fixture customer passphrase' })
    .expect(201);
  const original = await users
    .findOne({ emailNormalized: email })
    .select('+passwordHash')
    .exec();

  const result = await runProvisioner(
    JSON.stringify({ email: 'CUSTOMER@EXAMPLE.TEST', password }),
  );
  expect(result.status).toBe(1);
  expect(result.stderr).toMatch(/already registered/);
  expect(result.stderr).not.toContain(password);
  const account = await users
    .findOne({ emailNormalized: email })
    .select('+passwordHash')
    .exec();
  expect(account).toMatchObject({
    role: 'customer',
    passwordHash: original?.passwordHash,
  });
});

test('rejects malformed operator input without echoing it', async () => {
  const malformed = `{"password":"${password}"`;
  const result = await runProvisioner(malformed);
  expect(result.status).toBe(1);
  expect(result.stderr).toMatch(/valid credential JSON/);
  expect(result.stderr).not.toContain(password);
});
