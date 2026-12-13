import { stdin } from 'node:process';
import mongoose from 'mongoose';
import { credentials, hashPassword } from '../auth/credentials';
import { getUsers, isDuplicateUser } from '../auth/user';
import { mongoEnvironment } from '../config/env';

async function readCredentials() {
  if (stdin.isTTY) return undefined;

  stdin.setEncoding('utf8');
  let input = '';
  for await (const chunk of stdin) {
    input += chunk;
  }

  try {
    const result = credentials.safeParse(JSON.parse(input));
    return result.success ? result.data : undefined;
  } catch {
    return undefined;
  }
}

async function provisionAdmin() {
  const configuration = mongoEnvironment.safeParse(process.env);
  if (!configuration.success) {
    console.error('Missing or invalid configuration: MONGODB_URI');
    process.exitCode = 1;
    return;
  }

  const input = await readCredentials();
  if (!input) {
    console.error(
      'Pipe valid credential JSON with only email and password to stdin.',
    );
    process.exitCode = 1;
    return;
  }

  const connection = mongoose.createConnection();
  try {
    await connection.openUri(configuration.data.MONGODB_URI);
    const users = getUsers(connection);
    await users.init();
    await users.create({
      emailNormalized: input.email,
      passwordHash: await hashPassword(input.password),
      role: 'admin',
    });
    console.log('Administrator created.');
  } finally {
    await connection.close();
  }
}

provisionAdmin().catch((error: unknown) => {
  console.error(
    isDuplicateUser(error)
      ? 'Email is already registered; no account was changed.'
      : 'Could not provision administrator.',
  );
  process.exitCode = 1;
});
