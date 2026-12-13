import type { Connection } from 'mongoose';
import { getEvents } from '../events/event';
import { HttpError } from '../http/errors';
import { getBookings } from './booking';

export function cancelBooking(
  connection: Connection,
  bookingId: string,
  userId: string,
  now: () => Date,
) {
  const bookings = getBookings(connection);
  const events = getEvents(connection);

  return connection.transaction(async (session) => {
    const ownedBooking = { _id: bookingId, userId };
    const booking = await bookings
      .findOneAndUpdate(
        { ...ownedBooking, status: 'confirmed' },
        { $set: { status: 'cancelled', cancelledAt: now() } },
        { session, returnDocument: 'after' },
      )
      .exec();

    if (!booking) {
      if (!(await bookings.exists(ownedBooking).session(session))) {
        throw new HttpError(404, 'Booking not found');
      }
      throw new HttpError(409, 'Booking is already cancelled');
    }

    const time = now();
    const restored = await events.updateOne(
      {
        _id: booking.eventId,
        startsAt: { $gt: time },
        availableSeats: { $lte: Number.MAX_SAFE_INTEGER - booking.tickets },
      },
      { $inc: { availableSeats: booking.tickets } },
      { session },
    );

    if (!restored.matchedCount) {
      const event = await events
        .findById(booking.eventId)
        .select('startsAt')
        .session(session)
        .lean();
      if (!event) throw new HttpError(404, 'Event not found');
      if (event.startsAt <= time)
        throw new HttpError(409, 'Event has already started');
      throw new HttpError(
        409,
        'Seat capacity would exceed the supported limit',
      );
    }

    return booking;
  });
}
