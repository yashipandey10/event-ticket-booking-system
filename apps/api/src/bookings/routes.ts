import { Router, type RequestHandler } from 'express';
import type { Connection } from 'mongoose';
import { getEvents, publicEvent } from '../events/event';
import { HttpError, objectId, parseInput } from '../http/errors';
import { getBookings, publicBooking } from './booking';
import { cancelBooking } from './cancellation';

export function createBookingsRouter(
  connection: Connection,
  authenticate: RequestHandler,
  now: () => Date,
) {
  const router = Router();
  const bookings = getBookings(connection);
  const events = getEvents(connection);
  router.use(authenticate);

  router.get('/me', async (req, res) => {
    if (!req.auth) throw new HttpError(401, 'Authentication required');
    const history = await bookings
      .find({ userId: req.auth.id })
      .sort({ bookedAt: -1, _id: -1 })
      .lean();
    const related = await events
      .find({ _id: { $in: history.map(({ eventId }) => eventId) } })
      .lean();
    const eventById = new Map(
      related.map((event) => [event._id.toHexString(), publicEvent(event)]),
    );

    res.json({
      bookings: history.map((record) => {
        const booking = publicBooking(record);
        return { ...booking, event: eventById.get(booking.eventId) ?? null };
      }),
    });
  });

  router.post('/:id/cancel', async (req, res) => {
    if (!req.auth) throw new HttpError(401, 'Authentication required');
    const id = parseInput(objectId, req.params.id);
    const booking = await cancelBooking(connection, id, req.auth.id, now);
    res.json({ booking: publicBooking(booking) });
  });

  return router;
}
