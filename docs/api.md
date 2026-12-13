# API contract

Use JSON and `Content-Type: application/json` for requests with a body. Send `Authorization: Bearer <token>` on every route except registration and login. Admin access is based on the current server-side role.

| Method and path                  | Access        | Input                                       | Success                                                    |
| -------------------------------- | ------------- | ------------------------------------------- | ---------------------------------------------------------- |
| `POST /api/auth/register`        | Public        | `{ "email": "...", "password": "..." }`     | `201 { user }`                                             |
| `POST /api/auth/login`           | Public        | `{ "email": "...", "password": "..." }`     | `200 { token, tokenType: "Bearer", expiresIn: 900, user }` |
| `POST /api/events`               | Admin         | Full event body including `availableSeats`  | `201 { event }`                                            |
| `GET /api/events`                | Signed in     | None                                        | `200 { events: Event[] }`                                  |
| `GET /api/events/search`         | Signed in     | Optional query filters below                | `200 { events: Event[] }`                                  |
| `PUT /api/events/:id`            | Admin         | Full event details without `availableSeats` | `200 { event }`                                            |
| `DELETE /api/events/:id`         | Admin         | None                                        | `204` with no body                                         |
| `POST /api/events/:id/book`      | Signed in     | `{ "tickets": 2 }`                          | `201 { booking }`                                          |
| `POST /api/events/:id/add-seats` | Admin         | `{ "seats": 10 }`                           | `200 { event }`                                            |
| `GET /api/bookings/me`           | Signed in     | None                                        | `200 { bookings: BookingWithEvent[] }`                     |
| `POST /api/bookings/:id/cancel`  | Booking owner | None                                        | `200 { booking }`                                          |

IDs are 24-digit hexadecimal strings. A user is `{ id, email, role }`; see the [authentication examples](../README.md#authentication-api). There are no payment or refund operations.

## Events and search

Example creation body:

```json
{
  "code": "MUSIC-01",
  "name": "Evening Music",
  "venue": "City Hall",
  "category": "Music",
  "startsAt": "2035-05-02T17:30:00+05:30",
  "ticketPriceMinor": 25000,
  "availableSeats": 5
}
```

The response event has the same fields plus `id`, with `startsAt` converted to UTC (`2035-05-02T12:00:00.000Z` in this example). Use the same fields without `availableSeats` for a `PUT`. Codes are trimmed and uppercased. Event details cannot reset inventory. A reschedule requires both the current and new starts to be in the future. Deletion is blocked by any booking history, including cancelled bookings.

Prices are **integer INR paise** (`25000` is ₹250.00). Zero is valid for the price or initial seat inventory. Seat additions and `tickets` must be positive JSON integers. Unsafe quantities, totals, or capacity changes are rejected. Capacity includes seats held by confirmed bookings so that eligible cancellations can restore them.

| Search query parameter           | Meaning                                                             |
| -------------------------------- | ------------------------------------------------------------------- |
| `name`, `venue`                  | Case-insensitive literal substring                                  |
| `category`                       | Case-insensitive exact category                                     |
| `from`, `to`                     | Inclusive timestamps with an explicit offset or `Z`                 |
| `minPriceMinor`, `maxPriceMinor` | Inclusive bounds in paise; supply decimal digits without separators |

Filters combine with AND. Reversed ranges, unknown keys, and repeated parameters are invalid. URL-encode offsets containing `+`, or send UTC values. Both list routes return only events whose start is strictly in the future, sorted by start time then ID. Sold-out upcoming events are still listed.

## Bookings

Example `booking` object:

```json
{
  "id": "507f1f77bcf86cd799439011",
  "userId": "507f1f77bcf86cd799439012",
  "eventId": "507f1f77bcf86cd799439013",
  "tickets": 2,
  "unitPriceMinor": 25000,
  "totalPriceMinor": 50000,
  "bookedAt": "2035-05-01T12:00:00.000Z",
  "status": "confirmed"
}
```

Cancellation retains the booking, sets `status` to `cancelled`, and adds `cancelledAt` in UTC. Booking and cancellation both close at the start instant. `GET /api/bookings/me` returns both statuses, newest first, with an additional `event` object containing current event details (`null` if a reference is missing). Booking prices are historical snapshots even when the event price changes. An empty result is `{ "bookings": [] }`.

## Errors

Errors for these endpoints use `{ "error": "Human-readable message" }`. Use the status code for client behavior.

| Status | Meaning                                                                                                                                                          |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `400`  | Invalid body, query, or resource ID                                                                                                                              |
| `401`  | Missing or invalid authentication, or invalid login credentials                                                                                                  |
| `403`  | Administrator access required                                                                                                                                    |
| `404`  | Resource missing, or the booking is not owned by the caller                                                                                                      |
| `409`  | Duplicate normalized code/email, insufficient seats, started event, repeat cancellation, deletion blocked by history, or an unsupported price or capacity result |
| `413`  | JSON body exceeds the request size limit                                                                                                                         |
| `500`  | An unexpected server or database failure; failed transactions do not leave partial mutations                                                                     |
