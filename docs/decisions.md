# Decisions and assumptions

These decisions define the approved scope. Record any later changes here and update the affected acceptance criteria before implementing them.

## 01. npm workspaces and feature boundaries

Use `apps/api` and `apps/web`, a root lockfile, and feature-based organization. This makes it possible to test and deploy the two applications independently while keeping changes and tooling reviewable in one repository. Prefer direct feature code over abstractions that do not yet have multiple callers.

## 02. INR and time semantics

Use INR throughout. Amounts on the wire and in MongoDB are integer paise, including `ticketPriceMinor`, `unitPriceMinor`, `totalPriceMinor`, and price range bounds such as `minPriceMinor` and `maxPriceMinor`. For example, ₹499.50 is sent as `49950`. Format amounts as INR in React and convert decimal form input to integer paise without binary floating-point rounding errors. Allow free events.

Accept event date/time values with an explicit UTC offset, return UTC timestamps, and show a clear time-zone label in the UI. An event is upcoming only when its start is strictly later than now. Rescheduling requires the current and new start times to be in the future. Existing bookings follow the updated event date and time; their price is retained. The server is authoritative for start-time eligibility even if a browser view is stale.

## 03. Identity, privilege, and session lifetime

Trim and lowercase email addresses and trim and uppercase event codes. Enforce both with database-level unique indexes. Public registration always creates a customer and rejects a submitted role. Provision admins through a separate operator-only script; never ship default admin credentials. Admin users may also use authenticated customer routes.

Issue short-lived JWT bearer tokens and keep them in `sessionStorage` for the current tab. This preserves login on reload of that tab without long-lived browser storage. A token in `sessionStorage` is still readable by same-origin scripts, so an XSS flaw can expose it. Use HTTPS in production, avoid unsafe HTML rendering, never log tokens, and keep the lifetime short. Logout clears local session state; it does not revoke an already-issued token. Expiry or a rejected session leads to sign-in. A refresh-token flow is outside the current scope.

## 04. Search and error contract

Search only upcoming events. Combine provided filters with AND. Match literal case-insensitive substrings for name and venue and exact case-insensitive matches for category. Date and price bounds are inclusive, reversed ranges are invalid, and results are sorted by start time then event ID.

Use `400` for validation failures, `401` for missing or invalid authentication, `403` for missing admin authority, `404` for missing resources or bookings outside the caller's ownership, and `409` for state conflicts. Conflicts include duplicate event codes, insufficient seats, started-event mutations that require a future event, repeat cancellation, and deletion blocked by booking history.

## 05. Event history and inventory

Hard-delete only events with no bookings, including no cancelled bookings. This keeps references intact without adding an event-cancellation or refund workflow. A deleted unbooked event's code may be reused. Replacing event details via `PUT` does not reset inventory. Creation sets initial availability; administrators add positive quantities via `add-seats`. Only successful reservations and cancellations subtract or return seats.

Store the unit price and total on each booking. A price edit affects only future bookings. Confirmed and cancelled bookings are retained. This assessment records reservations; it does not process payment or refunds.

## 06. Concurrency and retries

Use conditional writes plus MongoDB transactions for booking and cancellation. A standalone MongoDB instance cannot exercise this behavior, so run a replica set in integration tests and use a transaction-capable Atlas deployment. Use the same guarded-write semantics in tests and production. Real overlapping requests, failure injection, and persisted-state assertions verify the invariants that mocks cannot demonstrate.

Disable repeat booking submission while a request is pending; do not silently retry ambiguous booking requests from the UI. Separate successful requests may create separate bookings. A cross-request idempotency contract is outside scope.

## 07. Evidence and release

Use genuine RED and GREEN commits, preceded by separate reviews and commit approvals. Add a refactor commit only when it records a real improvement after GREEN. Keep RED commits local until the corresponding GREEN or REFACTOR passes and the push is approved. Preserve the history without squash or rewrite. Use the original AI session exports and actual test artifacts as supporting evidence.

Require successful quality checks on the released revision and explicit deployment approval. Keep test and production data isolated and review Vercel, Render, and Atlas setup before activation. The candidate supplies their own **My AI Usage** reflection; preserve original assessment-related prompts under `prompts/`, with only explicitly permitted sensitive-information redactions.
