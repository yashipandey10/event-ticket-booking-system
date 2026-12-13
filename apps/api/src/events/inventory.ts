import { Types, type Connection } from 'mongoose';
import { getBookings } from '../bookings/booking';
import { HttpError } from '../http/errors';
import { getEvents } from './event';

export async function addSeatsToEvent(
  connection: Connection,
  eventId: string,
  seats: number,
) {
  const events = getEvents(connection);
  const bookings = getBookings(connection);
  await bookings.init();

  return connection.transaction(async (session) => {
    const [reserved] = await bookings
      .aggregate<{ tickets: number }>([
        {
          $match: { eventId: new Types.ObjectId(eventId), status: 'confirmed' },
        },
        { $group: { _id: null, tickets: { $sum: '$tickets' } } },
      ])
      .session(session);

    // Outstanding tickets still count toward capacity: their seats may need to be restored.
    const maxAvailable =
      Number.MAX_SAFE_INTEGER - seats - (reserved?.tickets ?? 0);
    const event = await events
      .findOneAndUpdate(
        { _id: eventId, availableSeats: { $lte: maxAvailable } },
        { $inc: { availableSeats: seats } },
        { session, returnDocument: 'after' },
      )
      .exec();

    if (!event) {
      if (!(await events.exists({ _id: eventId }).session(session))) {
        throw new HttpError(404, 'Event not found');
      }
      throw new HttpError(
        409,
        'Seat capacity would exceed the supported limit',
      );
    }
    return event;
  });
}
