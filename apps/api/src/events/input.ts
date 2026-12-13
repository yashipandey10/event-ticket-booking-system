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

export const seatAddition = z.strictObject({ seats: z.int().positive() });

const priceQuery = z
  .string()
  .regex(/^\d{1,16}$/)
  .transform(Number)
  .pipe(nonnegativeInteger);

export const eventSearch = z
  .strictObject({
    name: text.optional(),
    venue: text.optional(),
    category: text.optional(),
    from: dateTime.optional(),
    to: dateTime.optional(),
    minPriceMinor: priceQuery.optional(),
    maxPriceMinor: priceQuery.optional(),
  })
  .refine(
    ({ from, to }) => !from || !to || from <= to,
    'Date range is reversed',
  )
  .refine(
    ({ minPriceMinor, maxPriceMinor }) =>
      minPriceMinor === undefined ||
      maxPriceMinor === undefined ||
      minPriceMinor <= maxPriceMinor,
    'Price range is reversed',
  );
