import request from 'supertest';
import { createApp } from '../../src/app';

test('Supertest can send JSON through the server-free Express app', async () => {
  const app = createApp();
  app.post('/fixture', (req, res) => {
    res.json(req.body);
  });

  await request(app).post('/fixture').send({ message: 'fixture' }).expect(200, {
    message: 'fixture',
  });
});
