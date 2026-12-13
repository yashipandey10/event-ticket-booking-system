export type EventDetails = {
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPriceMinor: number;
};

export type Event = EventDetails & { id: string; availableSeats: number };
