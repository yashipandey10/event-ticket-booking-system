export const operator = {
  email: 'operator@example.test',
  password: 'fixture operator passphrase',
};

export const visitor = {
  email: 'visitor@example.test',
  password: 'fixture visitor passphrase',
};

const catalog = [
  ['JAZZ-14', 'Late Night Jazz', 'City Hall', 'Music', 49950, 8],
  ['ART-42', 'Gallery After Hours', 'Mosaic Gallery', 'Arts', 25000, 15],
  ['TECH-08', 'Future of the Web', 'Science Centre', 'Technology', 0, 0],
  ['FOOD-07', 'The Night Market', 'Riverside', 'Food', 19900, 6],
  ['MOVE-03', 'Sunrise Movement', 'Lake Gardens', 'Wellness', 8500, 19],
  ['MUSIC-60', 'Open Air Orchestra', 'The Amphitheatre', 'Music', 84000, 22],
];

export function demoEvents() {
  return catalog.map(
    (
      [code, name, venue, category, ticketPriceMinor, availableSeats],
      index,
    ) => ({
      code,
      name,
      venue,
      category,
      ticketPriceMinor,
      availableSeats,
      startsAt: new Date(Date.now() + (index + 1) * 86400000),
    }),
  );
}
