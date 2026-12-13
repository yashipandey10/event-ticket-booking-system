import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { createApp } from '../apps/api/src/app.ts';
import { hashPassword } from '../apps/api/src/auth/credentials.ts';
import { getUsers } from '../apps/api/src/auth/user.ts';
import { getEvents } from '../apps/api/src/events/event.ts';
import { startTestDatabase } from '../apps/api/test/support/test-database.ts';
import { demoEvents, operator } from './fixtures.mjs';
import { URL } from 'node:url';

const database = await startTestDatabase();
let api;
let web;
let shuttingDown = false;

async function stop() {
  if (shuttingDown) return;
  shuttingDown = true;
  try {
    await web?.close();
    if (api?.listening) await new Promise((resolve) => api.close(resolve));
  } finally {
    await database.stop();
  }
}

process.once('SIGINT', () => void stop());
process.once('SIGTERM', () => void stop());

try {
  const { connection } = database;
  const users = getUsers(connection);
  const events = getEvents(connection);
  await Promise.all([users.init(), events.init()]);
  await users.create({
    emailNormalized: operator.email,
    passwordHash: await hashPassword(operator.password),
    role: 'admin',
  });
  await events.insertMany(demoEvents());

  api = createApp({
    connection,
    jwtSecret: randomBytes(32).toString('hex'),
  }).listen(0, '127.0.0.1');
  await once(api, 'listening');
  const target = `http://127.0.0.1:${api.address().port}`;
  web = await createServer({
    root: fileURLToPath(new URL('../apps/web', import.meta.url)),
    server: {
      host: '127.0.0.1',
      port: 4179,
      strictPort: true,
      proxy: { '/api': target },
    },
  });
  await web.listen();
} catch (error) {
  await stop();
  throw error;
}
