import { Router, type RequestHandler } from 'express';
import { mongo, type Connection } from 'mongoose';
import { z } from 'zod';
import { requireAdmin } from '../auth/authorization';
import { publicBooking } from '../bookings/booking';
import { reserveTickets } from '../bookings/reservation';
import { HttpError, objectId, parseInput } from '../http/errors';
import { deleteUnbookedEvent } from './deletion';
import { getEvents, publicEvent } from './event';
import { eventDetails, eventSearch, newEvent, seatAddition } from './input';

const eventOrder = { startsAt: 1, _id: 1 } as const;
const bookingInput = z.strictObject({ tickets: z.int().positive() });

function literalPattern(value: string, exact = false) {
  const escaped = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(exact ? `^${escaped}$` : escaped, 'i');
}

async function withUniqueCode<T>(write: Promise<T>) {
  try {
    return await write;
  } catch (error) {
    if (error instanceof mongo.MongoServerError && error.code === 11000) {
      throw new HttpError(409, 'Event code is already used');
    }
    throw error;
  }
}

export function createEventsRouter(
  connection: Connection,
  authenticate: RequestHandler,
  now: () => Date,
) {
  const router = Router();
  const events = getEvents(connection);
  router.use(authenticate);

  router.post('/', requireAdmin, async (req, res) => {
    const input = parseInput(newEvent, req.body);
    await events.init();
    const event = await withUniqueCode(events.create(input));
    res.status(201).json({ event: publicEvent(event) });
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

  router.put('/:id', requireAdmin, async (req, res) => {
    const id = parseInput(objectId, req.params.id);
    const details = parseInput(eventDetails, req.body);
    await events.init();

    const time = now();
    // A started event can retain its time but cannot be rescheduled.
    const currentStart =
      details.startsAt > time ? { $gt: time } : details.startsAt;
    const event = await withUniqueCode(
      events
        .findOneAndUpdate(
          { _id: id, startsAt: currentStart },
          { $set: details },
          { returnDocument: 'after' },
        )
        .exec(),
    );

    if (!event) {
      if (!(await events.exists({ _id: id })))
        throw new HttpError(404, 'Event not found');
      throw new HttpError(
        409,
        'Both start times must be in the future to reschedule',
      );
    }
    res.json({ event: publicEvent(event) });
  });

  router.post('/:id/add-seats', requireAdmin, async (req, res) => {
    const id = parseInput(objectId, req.params.id);
    const { seats } = parseInput(seatAddition, req.body);
    const event = await events
      .findOneAndUpdate(
        { _id: id, availableSeats: { $lte: Number.MAX_SAFE_INTEGER - seats } },
        { $inc: { availableSeats: seats } },
        { returnDocument: 'after' },
      )
      .exec();
    if (!event) {
      if (!(await events.exists({ _id: id })))
        throw new HttpError(404, 'Event not found');
      throw new HttpError(
        409,
        'Seat capacity would exceed the supported limit',
      );
    }
    res.json({ event: publicEvent(event) });
  });

  router.post('/:id/book', async (req, res) => {
    if (!req.auth) throw new HttpError(401, 'Authentication required');
    const eventId = parseInput(objectId, req.params.id);
    const { tickets } = parseInput(bookingInput, req.body);
    const booking = await reserveTickets(
      connection,
      eventId,
      req.auth.id,
      tickets,
      now,
    );
    res.status(201).json({ booking: publicBooking(booking) });
  });

  router.delete('/:id', requireAdmin, async (req, res) => {
    const id = parseInput(objectId, req.params.id);
    await deleteUnbookedEvent(connection, id);
    res.status(204).end();
  });

  return router;
}
