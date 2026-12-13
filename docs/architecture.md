# Architecture

This is the approved target design. [Requirements](requirements.md) tracks implementation and verification; [decisions](decisions.md) records product assumptions and trade-offs.

## System boundaries

Use a single Git repository and npm workspace lockfile.

| Location        | Responsibility                                                                                                                                                                                              |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/api`      | Node.js, Express, and TypeScript. Organize `auth`, `events`, and `bookings` by feature. Use Zod at the HTTP boundary and Mongoose for persistence.                                                          |
| `apps/web`      | React, TypeScript, and Vite. Use semantic HTML5, CSS3, and Tailwind CSS. Organize session, customer, and admin flows by feature, with a small authenticated API client and shared UI controls where useful. |
| Repository root | Workspace scripts, ESLint and Prettier, GitHub Actions, Playwright journeys, documentation, and original AI session exports.                                                                                |

Express handlers translate validated requests and domain errors to HTTP responses. Feature logic owns authorization checks and write invariants; Mongoose models define documents and indexes. Keep the Express app separable from the HTTP listener so Supertest can exercise the real routes. Avoid a generic repository layer or a global client state framework unless a concrete need arises.

The browser sends a JWT bearer token from session storage. The API checks the signature and expiration and resolves the current user and role from the database. Admin permissions and booking ownership are enforced by the API. Provision admins through an operator-only script that reads credentials from a protected input, hashes the password with bcrypt, and does not log secrets or silently promote an existing customer. Use Zod validation with bcrypt's password byte limit in mind.

## MongoDB model

| Collection | Fields                                                                                                                                                | Indexes                                                                   |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `users`    | `_id`, `emailNormalized`, `passwordHash`, `role` (`customer` or `admin`), creation/update timestamps                                                  | Unique `emailNormalized`.                                                 |
| `events`   | `_id`, `code`, `name`, `venue`, `category`, `startsAt`, `ticketPriceMinor`, `availableSeats`, creation/update timestamps                              | Unique normalized `code`; `(startsAt, _id)` for stable upcoming ordering. |
| `bookings` | `_id`, `userId`, `eventId`, `tickets`, `unitPriceMinor`, `totalPriceMinor`, `bookedAt`, `status` (`confirmed` or `cancelled`), optional `cancelledAt` | `(userId, bookedAt, _id)` for history; `eventId` for deletion checks.     |

Store dates as UTC instants and INR amounts as integer paise. Prices and initial seats can be zero. Require safe integers and guard calculated totals and inventory increments. Wait for unique indexes to be ready before testing or accepting writes; application-side duplicate checks alone cannot resolve concurrent writes. API responses never serialize password hashes.

## Writes and invariants

- **Book:** In one replica-set transaction, conditionally decrement `availableSeats` on an event that is still upcoming and has enough seats. Read the price from that write, compute the total in paise, and insert a confirmed booking. Any failure rolls both operations back.
- **Cancel:** In one transaction, conditionally transition the owner's confirmed booking to cancelled and increase inventory only if the event is still upcoming. Failure of either write aborts both. The status precondition prevents a second increment.
- **Delete:** In a transaction, check for any booking history and remove the event only when none exists. A reservation writes the same event document, so booking and deletion conflict rather than leaving an orphan. Retries must re-read the conditions.
- **Update details and add seats:** Scope event detail writes to editable fields. Adding seats uses a transaction and guarded increment to keep available seats plus confirmed tickets within the safe integer limit. Confirmed tickets count toward capacity because cancellation can restore them. A booking concurrent with a price change takes the price at its successful inventory write. A price change never mutates existing bookings.

Evaluate booking and cancellation cutoff using authoritative server time at the guarded event write, including on retries. A test clock should support exact boundary assertions. Transaction retry handling belongs around the feature transaction; retrying must not emit duplicate side effects. Only return success after commit. For each event, `availableSeats + sum(confirmed tickets)` equals initial inventory plus all admin seat additions. Booking and cancellation move seats between those two terms.

## Frontend design gate

Before frontend development, review customer and admin wireframes at mobile, tablet, and desktop widths. Describe typography, palette and contrast, spacing, navigation, event cards, filter layout, and shared form controls. Define keyboard/focus behavior and explicit loading, empty, success, validation, and error states. Include INR totals, clear time zones, and the visible rules for booking and cancellation. The [UI checklist](requirements.md#frontend-and-ui-design) defines the required screens and interactions.

## Test and delivery path

- **Local and CI tests:** Use Jest for pure backend behavior and Supertest for real route and persistence checks. Use a disposable MongoDB replica set and isolated databases for parallel suites. Exercise overlapping booking/cancellation requests, rollback after a partial write, authorization, exact start times, and final database invariants. Use Vitest and React Testing Library for customer and admin interactions. Run Playwright against the built stack with controlled fixtures and a separate test database.
- **Quality gates:** Configure GitHub Actions during foundation work. Use `npm ci` and a pinned Node.js version, then run lint, formatting, type checking, backend/frontend tests, production builds, and applicable Playwright journeys. Upload actual test reports and coverage artifacts, with Playwright failure artifacts as appropriate. Assess meaningful coverage by checking the business-rule cases and reviewing uncovered branches.
- **Production:** Use Vercel for the frontend, Render for the API, and a persistent MongoDB Atlas database with transaction support. Review the actual deployment configuration before enabling it. Gate release on successful checks for the same revision and explicit approval through a protected deployment environment. Disable ungated automatic production releases. Keep database credentials and signing keys server-side; configure the API to accept only approved web origins. Confirm API readiness before promoting the frontend.
- **Verification:** Record actual GitHub Actions run links and test artifacts. Verify live URLs and the deployed revision, then run customer and admin smoke tests using designated verification accounts and test events. Record results rather than inferring success from a deployment status.
