import { Router, type RequestHandler } from 'express';
import { mongo } from 'mongoose';
import { requireAdmin } from '../auth/authorization';
import { HttpError, parseInput } from '../http/errors';
import { publicEvent, type getEvents } from './event';
import { eventSearch, newEvent } from './input';

const eventOrder = { startsAt: 1, _id: 1 } as const;

function literalPattern(value: string, exact = false) {
  const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(exact ? `^${escaped}$` : escaped, 'i');
}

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
      .sort(eventOrder)
      .lean();
    res.json({ events: upcoming.map(publicEvent) });
  });

  router.get('/search', async (req, res) => {
    const { name, venue, category, from, to, minPriceMinor, maxPriceMinor } =
      parseInput(eventSearch, req.query);
    const price = {
      ...(minPriceMinor !== undefined && { $gte: minPriceMinor }),
      ...(maxPriceMinor !== undefined && { $lte: maxPriceMinor }),
    };
    const matches = await events
      .find({
        startsAt: {
          $gt: now(),
          ...(from && { $gte: from }),
          ...(to && { $lte: to }),
        },
        ...(name && { name: literalPattern(name) }),
        ...(venue && { venue: literalPattern(venue) }),
        ...(category && { category: literalPattern(category, true) }),
        ...(Object.keys(price).length > 0 && { ticketPriceMinor: price }),
      })
      .sort(eventOrder)
      .lean();
    res.json({ events: matches.map(publicEvent) });
  });

  return router;
}
