import type { Connection } from 'mongoose';
import { getBookings } from '../bookings/booking';
import { HttpError } from '../http/errors';
import { getEvents } from './event';

export async function deleteUnbookedEvent(
  connection: Connection,
  eventId: string,
) {
  const events = getEvents(connection);
  const bookings = getBookings(connection);
  await bookings.init();

  await connection.transaction(async (session) => {
    if (await bookings.exists({ eventId }).session(session)) {
      throw new HttpError(409, 'Event has booking history');
    }

    // Reserving seats writes this same event, so a concurrent booking conflicts with deletion.
    const result = await events.deleteOne({ _id: eventId }, { session });
    if (!result.deletedCount) throw new HttpError(404, 'Event not found');
  });
}
