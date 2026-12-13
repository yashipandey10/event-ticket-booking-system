import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../../src/app';

test('Supertest can send JSON through the server-free Express app', async () => {
  const connection = mongoose.createConnection();
  const app = createApp({
    connection,
    jwtSecret: randomBytes(32).toString('hex'),
  });
  app.post('/fixture', (req, res) => {
    res.json(req.body);
  });

  try {
    await request(app)
      .post('/fixture')
      .send({ message: 'fixture' })
      .expect(200, {
        message: 'fixture',
      });
  } finally {
    await connection.close();
  }
});
import { randomBytes } from 'node:crypto';
