import type { Connection } from 'mongoose';
import { getEvents } from '../events/event';
import { HttpError } from '../http/errors';
import { getBookings } from './booking';

export async function reserveTickets(
  connection: Connection,
  eventId: string,
  userId: string,
  tickets: number,
  now: () => Date,
) {
  const events = getEvents(connection);
  const bookings = getBookings(connection);
  await bookings.init();

  return connection.transaction(async (session) => {
    const bookedAt = now();
    const event = await events
      .findOneAndUpdate(
        {
          _id: eventId,
          startsAt: { $gt: bookedAt },
          availableSeats: { $gte: tickets },
        },
        { $inc: { availableSeats: -tickets } },
        { session, returnDocument: 'after' },
      )
      .exec();

    if (!event) {
      const current = await events
        .findById(eventId)
        .select('startsAt')
        .session(session)
        .lean();
      if (!current) throw new HttpError(404, 'Event not found');
      if (current.startsAt <= bookedAt)
        throw new HttpError(409, 'Event has already started');
      throw new HttpError(409, 'Not enough seats available');
    }

    const unitPriceMinor = event.ticketPriceMinor;
    const totalPriceMinor = unitPriceMinor * tickets;
    if (!Number.isSafeInteger(totalPriceMinor)) {
      throw new HttpError(
        409,
        'Booking total exceeds the supported price limit',
      );
    }

    return new bookings({
      eventId,
      userId,
      tickets,
      unitPriceMinor,
      totalPriceMinor,
      bookedAt,
      status: 'confirmed',
    }).save({ session });
  });
}
