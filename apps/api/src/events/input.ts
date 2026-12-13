import { z } from 'zod';

const text = z.string().trim().min(1).max(120);
const dateTime = z.iso
  .datetime({ offset: true })
  .transform((value) => new Date(value));
const nonnegativeInteger = z.int().nonnegative();

export const eventDetails = z.strictObject({
  code: text.toUpperCase(),
  name: text,
  venue: text,
  category: text,
  startsAt: dateTime,
  ticketPriceMinor: nonnegativeInteger,
});

export const newEvent = eventDetails.extend({
  availableSeats: nonnegativeInteger,
});
