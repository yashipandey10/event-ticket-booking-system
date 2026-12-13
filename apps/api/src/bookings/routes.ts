import { Router, type RequestHandler } from 'express';
import type { Connection } from 'mongoose';
import { getEvents, publicEvent } from '../events/event';
import { HttpError } from '../http/errors';
import { getBookings, publicBooking } from './booking';

export function createBookingsRouter(
  connection: Connection,
  authenticate: RequestHandler,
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

  return router;
}
