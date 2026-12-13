import { randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app';
import { hashPassword } from '../../src/auth/credentials';
import { getUsers } from '../../src/auth/user';
import { startTestDatabase } from './test-database';

export const today = '2035-05-01T12:00:00.000Z';
export const eventFields = {
  code: 'MUSIC-01',
  name: 'Evening Music',
  venue: 'City Hall',
  category: 'Music',
  startsAt: '2035-05-02T12:00:00.000Z',
  ticketPriceMinor: 25000,
  availableSeats: 5,
};

export async function startBackend() {
  const database = await startTestDatabase();
  try {
    const jwtSecret = randomBytes(32).toString('hex');
    const users = getUsers(database.connection);
    await users.init();
    const passwordHash = await hashPassword('fixture passphrase');
    const identities = await users.insertMany(
      (['admin', 'customer', 'other'] as const).map((name) => ({
        emailNormalized: `${name}@example.test`,
        passwordHash,
        role: name === 'admin' ? 'admin' : 'customer',
      })),
    );
    const [admin, customer, other] = identities.map(
      (user) =>
        `Bearer ${jwt.sign({}, jwtSecret, { subject: user.id, expiresIn: 900 })}`,
    );
    let instant = today;
    const app = request(
      createApp({
        connection: database.connection,
        jwtSecret,
        now: () => new Date(instant),
      }),
    );

    async function event(fields: Partial<typeof eventFields> = {}) {
      const response = await app
        .post('/api/events')
        .set('Authorization', admin)
        .send({ ...eventFields, ...fields })
        .expect(201);
      return response.body.event;
    }

    return {
      ...database,
      app,
      admin,
      customer,
      other,
      customerId: identities[1].id,
      event,
      setTime(value: string) {
        instant = value;
      },
    };
  } catch (error) {
    await database.stop();
    throw error;
  }
}
