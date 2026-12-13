import {
  Schema,
  type Connection,
  type InferSchemaType,
  type Types,
} from 'mongoose';

const eventSchema = new Schema(
  {
    code: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    venue: { type: String, required: true },
    category: { type: String, required: true },
    startsAt: { type: Date, required: true },
    ticketPriceMinor: { type: Number, required: true },
    availableSeats: { type: Number, required: true },
  },
  { timestamps: true },
);

eventSchema.index({ startsAt: 1, _id: 1 });

export function getEvents(connection: Connection) {
  return connection.model('Event', eventSchema);
}

export function publicEvent(
  event: InferSchemaType<typeof eventSchema> & { _id: Types.ObjectId },
) {
  const {
    _id,
    code,
    name,
    venue,
    category,
    startsAt,
    ticketPriceMinor,
    availableSeats,
  } = event;
  return {
    id: _id.toHexString(),
    code,
    name,
    venue,
    category,
    startsAt,
    ticketPriceMinor,
    availableSeats,
  };
}
