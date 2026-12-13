export type EventDetails = {
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPriceMinor: number;
};

export type Event = EventDetails & { id: string; availableSeats: number };

export type Booking = {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPriceMinor: number;
  totalPriceMinor: number;
  bookedAt: string;
  status: 'confirmed' | 'cancelled';
  cancelledAt?: string;
};

export type BookingWithEvent = Booking & { event: Event | null };
