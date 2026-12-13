import {
  Schema,
  type Connection,
  type InferSchemaType,
  type Types,
} from 'mongoose';

const bookingSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, required: true, ref: 'User' },
  eventId: { type: Schema.Types.ObjectId, required: true, ref: 'Event' },
  tickets: { type: Number, required: true },
  unitPriceMinor: { type: Number, required: true },
  totalPriceMinor: { type: Number, required: true },
  bookedAt: { type: Date, required: true },
  status: {
    type: String,
    enum: ['confirmed', 'cancelled'] as const,
    required: true,
  },
  cancelledAt: Date,
});

bookingSchema.index({ userId: 1, bookedAt: -1, _id: -1 });
bookingSchema.index({ eventId: 1 });

export function getBookings(connection: Connection) {
  return connection.model('Booking', bookingSchema);
}

export function publicBooking(
  booking: InferSchemaType<typeof bookingSchema> & { _id: Types.ObjectId },
) {
  const {
    _id,
    userId,
    eventId,
    tickets,
    unitPriceMinor,
    totalPriceMinor,
    bookedAt,
    status,
    cancelledAt,
  } = booking;
  return {
    id: _id.toHexString(),
    userId: userId.toHexString(),
    eventId: eventId.toHexString(),
    tickets,
    unitPriceMinor,
    totalPriceMinor,
    bookedAt,
    status,
    ...(cancelledAt && { cancelledAt }),
  };
}
