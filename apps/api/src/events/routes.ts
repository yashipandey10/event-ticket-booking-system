import { Router, type RequestHandler } from 'express';
import { mongo } from 'mongoose';
import { requireAdmin } from '../auth/authorization';
import { HttpError, parseInput } from '../http/errors';
import { publicEvent, type getEvents } from './event';
import { newEvent } from './input';

export function createEventsRouter(
  events: ReturnType<typeof getEvents>,
  authenticate: RequestHandler,
  now: () => Date,
) {
  const router = Router();
  router.use(authenticate);

  router.post('/', requireAdmin, async (req, res) => {
    const input = parseInput(newEvent, req.body);
    await events.init();
    try {
      const event = await events.create(input);
      res.status(201).json({ event: publicEvent(event) });
    } catch (error) {
      if (error instanceof mongo.MongoServerError && error.code === 11000) {
        throw new HttpError(409, 'Event code is already used');
      }
      throw error;
    }
  });

  router.get('/', async (_req, res) => {
    const upcoming = await events
      .find({ startsAt: { $gt: now() } })
      .sort({ startsAt: 1, _id: 1 })
      .lean();
    res.json({ events: upcoming.map(publicEvent) });
  });

  return router;
}
