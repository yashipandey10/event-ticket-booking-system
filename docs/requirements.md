# Requirements and verification checklist

This is the traceability record for the Incubyte Software Craftsperson Apprentice assessment. Each row has its own acceptance criteria. All unchecked rows are open. Check a row only when its deliverable exists and the verification column links to actual evidence (test, run, review, or artifact). The verification entries below are planned checks until those links are added.

## Mandatory assessment requirements

### REST API

| ID | Done | Endpoint | Access and acceptance criteria | Verification |
| --- | --- | --- | --- | --- |
| API-01 | [ ] | `POST /api/auth/register` | Public. Valid input creates a customer with a hashed password; invalid input and duplicate email are rejected. | Jest/Supertest: registration, stored hash, duplicate and invalid input. |
| API-02 | [ ] | `POST /api/auth/login` | Public. Valid credentials return a JWT; invalid credentials are rejected without revealing whether an email exists. | Jest/Supertest: login and use of the issued token on a protected route. |
| API-03 | [ ] | `POST /api/events` | Admin only. Creates an event with all required fields; rejects invalid input and duplicate codes. | Jest/Supertest: creation, validation, duplicate and access cases. |
| API-04 | [ ] | `GET /api/events` | Authenticated. Lists all upcoming events; excludes events starting now or earlier. | Jest/Supertest: upcoming, exact boundary, started, and empty fixtures. |
| API-05 | [ ] | `GET /api/events/search` | Authenticated. Filters upcoming events by name, venue, category, date range, and price range. Each filter works alone and in combination. | Jest/Supertest: each filter, combined query, inclusive bounds, reversed ranges, and started-event exclusion. |
| API-06 | [ ] | `PUT /api/events/:id` | Admin only. Updates editable event details; rejects duplicate codes and leaves inventory unchanged. | Jest/Supertest: update, collision, invalid request, and unchanged seats. |
| API-07 | [ ] | `DELETE /api/events/:id` | Admin only. Deletes an existing event with no booking history; rejects deletion with confirmed or cancelled booking history. | Jest/Supertest: deletion, missing event, and both history statuses. |
| API-08 | [ ] | `POST /api/events/:id/book` | Authenticated. Accepts an integer `tickets` count and returns the user's confirmed booking when all rules pass. | Jest/Supertest: successful booking and persisted inventory and booking. |
| API-09 | [ ] | `POST /api/events/:id/add-seats` | Admin only. Accepts a positive integer `seats` count and increases available inventory by exactly that amount. | Jest/Supertest: seat increment, rejected input, and access cases. |
| API-10 | [ ] | `GET /api/bookings/me` | Authenticated. Returns only the caller's bookings, including both confirmed and cancelled statuses. | Jest/Supertest: mixed users, both statuses, and empty history. |
| API-11 | [ ] | `POST /api/bookings/:id/cancel` | Booking owner only. Cancels an eligible booking and restores its seats. | Jest/Supertest: owner success, unauthorized caller, and persisted outcome. |

### Event and booking rules

| ID | Done | Acceptance criteria | Verification |
| --- | --- | --- | --- |
| RULE-01 | [ ] | Each event has a unique ID, unique event code, name, venue, category, date and time, ticket price, and available seats. | Persistence and response assertions on created events. |
| RULE-02 | [ ] | Duplicate event codes are rejected on creation and update, including case and whitespace variants. | Integration tests for both writes and the unique database index. |
| RULE-03 | [ ] | Ticket quantity is a whole number of at least one. Zero, negative, fractional, missing, and string quantities are rejected. | Validation tests and persisted inventory assertions. |
| RULE-04 | [ ] | Exactly the remaining number of seats can be booked; a larger quantity is rejected. | Integration tests for exact capacity, insufficient capacity, and sold-out events. |
| RULE-05 | [ ] | Invalid or rejected requests do not alter inventory or create or change a booking. | Compare persisted state before and after invalid, rejected, and conflicting mutations. |
| RULE-06 | [ ] | Events cannot be booked at or after their start time. | Controlled-clock tests immediately before, at, and after start. |
| RULE-07 | [ ] | A confirmed booking stores user, event, ticket count, total price at booking time, booking timestamp, and status. | Assert persisted fields and the returned booking. |
| RULE-08 | [ ] | Only the owner may cancel, even if another caller is an admin. | Integration tests with a non-owner customer, a non-owner admin, and the owner. |
| RULE-09 | [ ] | Cancellation is permitted only before the event starts. | Controlled-clock boundary tests and persisted state checks. |
| RULE-10 | [ ] | Successful cancellation restores exactly the booked ticket count. | Assert the inventory delta in MongoDB. |
| RULE-11 | [ ] | Successful cancellation marks the booking cancelled and records when it was cancelled. | Assert the persisted status and cancellation timestamp. |
| RULE-12 | [ ] | A booking cannot be cancelled twice. A repeat request changes neither inventory nor booking. | Sequential cancellation integration test. |

### Frontend and UI design

| ID | Done | Acceptance criteria | Verification |
| --- | --- | --- | --- |
| UI-01 | [ ] | Review a dedicated design phase before writing frontend functionality: page layouts, visual system, responsive behavior, and interaction states. | Reviewed wireframes or mockups and component/state inventory. |
| UI-02 | [ ] | Build with React, TypeScript, Vite, semantic HTML5, CSS3, and Tailwind CSS. | Dependency and source review; production build. |
| UI-03 | [ ] | Registration page submits valid details and explains invalid input or server errors. | React Testing Library and Playwright registration flow. |
| UI-04 | [ ] | Login page signs in a user and provides useful feedback for invalid credentials. | React Testing Library and Playwright login flow. |
| UI-05 | [ ] | Upcoming events dashboard shows event cards with event details, dates, prices, and seat availability. | Component tests and customer journey. |
| UI-06 | [ ] | Search supports a name query and category, venue, date, and price filters. | UI tests for submitting and clearing filters; Playwright search. |
| UI-07 | [ ] | A customer can choose a whole ticket quantity, preview the total, and book. Confirmation and failure are clearly communicated. | Component tests for quantity, totals, and feedback; Playwright booking. |
| UI-08 | [ ] | Booking controls are disabled or unavailable for sold-out and started events. | Component tests for both states and server rejection after stale data. |
| UI-09 | [ ] | My Bookings shows confirmed and cancelled bookings with the original price. | Component tests for both statuses and a customer journey. |
| UI-10 | [ ] | Cancellation controls appear only for eligible bookings. After success, status and controls update. | Component tests for eligible and ineligible states; Playwright cancellation. |
| UI-11 | [ ] | The admin dashboard lets admins create events. | Component and Playwright creation checks. |
| UI-12 | [ ] | The admin dashboard lets admins edit event details. | Component and Playwright update checks. |
| UI-13 | [ ] | The admin dashboard lets admins delete eligible events and explains a booking-history conflict. | Component conflict test and Playwright delete flow. |
| UI-14 | [ ] | The admin dashboard lets admins add seats and shows the new availability. | Component and Playwright add-seats checks. |
| UI-15 | [ ] | Layouts work on desktop, tablet, and mobile and use a consistent type scale, spacing, and colour palette. | Visual review across viewports and finished screenshots. |
| UI-16 | [ ] | Shared controls are accessible: keyboard-operable, visibly focused, labelled, and provide perceivable feedback. | Semantic RTL queries, keyboard checks, and contrast review. |
| UI-17 | [ ] | Data views and mutations provide useful loading, empty, success, and error states. | Component tests for each applicable state. |
| UI-18 | [ ] | Forms associate validation messages with the relevant controls and preserve useful input after failure. | Component tests and keyboard/form review. |

### Quality, delivery, and submission

| ID | Done | Acceptance criteria | Verification |
| --- | --- | --- | --- |
| QA-01 | [ ] | API uses Node.js, Express, TypeScript, MongoDB/Mongoose, Zod, JWT, and bcrypt. | Source, dependency, and integration review. |
| QA-02 | [ ] | Jest and Supertest cover mandatory API rules, authentication, authorization, validation, duplicate codes, and search. Every protected route rejects missing, invalid, or expired JWTs; every admin route rejects authenticated customers. | Test links for API and RULE entries, route access checks, and actual suite report. |
| QA-03 | [ ] | Integration tests run on an isolated transaction-capable MongoDB replica set with no production access. | Local and CI configuration and successful transaction test run. |
| QA-04 | [ ] | Vitest and React Testing Library cover critical customer and admin interactions. | Frontend test links and actual suite report. |
| QA-05 | [ ] | Playwright exercises major customer and admin journeys. | Browser test links and actual report. |
| QA-06 | [ ] | Actual backend and frontend test reports and coverage results are generated; assess coverage against the business-rule list. | CI artifacts and documented results. |
| CI-01 | [ ] | GitHub Actions quality workflow is configured during foundation work. | Workflow diffs and run URL. |
| CI-02 | [ ] | The workflow installs dependencies and runs ESLint, Prettier checks, type checks, backend and frontend tests, builds, and appropriate E2E tests. | Successful run showing each check executed. |
| CI-03 | [ ] | The workflow uploads real test reports and coverage artifacts. | Artifact links from a verified run. |
| CI-04 | [ ] | Production releases are gated on successful checks for the same revision and require approval. | Reviewed release configuration and gated release evidence. |
| CI-05 | [ ] | Vercel frontend, Render API, and persistent Atlas database are deployed after approval. | Reviewed configuration and live deployment links. |
| CI-06 | [ ] | Actual CI and deployed production behavior are verified, including customer and admin smoke tests. | Actions run and release links; recorded smoke-test outcomes. |
| SUB-01 | [ ] | `README.md` explains the project and provides reproducible local setup and run instructions. | Setup followed in a clean checkout. |
| SUB-02 | [ ] | Placeholder environment examples cover required variables and contain no credentials. | Review examples against setup and configuration. |
| SUB-03 | [ ] | Architecture and important engineering decisions and trade-offs are maintained. | Reviewed docs matched to the implementation. |
| SUB-04 | [ ] | Submission includes actual screenshots of the finished app. | Linked screenshots of customer and admin views. |
| SUB-05 | [ ] | Submission includes actual test results and coverage. Reviewed submission copies can be tracked under `docs/evidence/`. | Published summary linked to reports and the tested revision. |
| SUB-06 | [ ] | A detailed **My AI Usage** section lists tools, describes how they were used, and includes the candidate's own reflection. | Candidate review of the final section. |
| SUB-07 | [ ] | Original assessment-related AI session exports are preserved in root `prompts/`, with only explicitly permitted sensitive-information redactions. | Candidate verification of exports and any permitted redactions. |
| SUB-08 | [ ] | Submission contains working live deployment links. | Follow the links and verify the deployed revision. |
| SUB-09 | [ ] | Fresh Git repository keeps genuine incremental RED and GREEN commits and separate meaningful refactors when warranted, without squashing or rewriting. | Inspect Git history and corresponding test evidence. |
| SUB-10 | [ ] | Commits, pushes, deployments, and destructive actions have explicit approval; applicable AI co-author trailers are present. | Review approvals and commit messages. |
| SUB-11 | [ ] | No credentials are exposed or committed; CI, environment examples, and submission artifacts are safe to share. | Configuration, staged diff, and artifact review before publication. |

## Documented product assumptions

| ID | Done | Acceptance criteria | Verification |
| --- | --- | --- | --- |
| ASSUME-01 | [ ] | Prices are INR; the API documents integer paise for event prices, price filters, and booking totals. The UI displays INR and converts inputs without floating-point rounding errors. | API examples, conversion tests, and UI price-format tests. |
| ASSUME-02 | [ ] | Event timestamps require an explicit offset, are stored in UTC, and are displayed with a clear time zone. Pre-start rescheduling updates the schedule followed by existing bookings. | API boundary and rescheduling tests; UI date review. |
| ASSUME-03 | [ ] | Emails and event codes are normalized and uniquely indexed. | Persistence tests with normalized variants. |
| ASSUME-04 | [ ] | Hard deletion is allowed only for events with no booking history; a deleted unbooked event's code can be reused. | Integration tests and documented deletion decision. |
| ASSUME-05 | [ ] | Event detail updates and inventory changes use separate API operations. Creation permits zero seats; add-seats requires a positive integer. | Validation and integration tests. |
| ASSUME-06 | [ ] | Search is upcoming-only, combines filters with AND, uses literal case-insensitive name/venue matching, exact case-insensitive category matching, inclusive ranges, and stable ordering. | Search contract and integration tests. |
| ASSUME-07 | [ ] | Reloading the same tab retains a valid session until the short-lived JWT expires; logout clears it. | Frontend reload, expiry, and logout tests. |
| ASSUME-08 | [ ] | The UI guards against repeated submission while a booking is pending; separate valid requests can create separate bookings. | Component pending-state test and API contract. |

## Additional engineering improvements

These track engineering goals separately from the core endpoint and business-rule contract. Concurrency, rollback, privilege protection, and price history are approved scope; defensive numeric limits are an additional improvement.

| ID | Done | Acceptance criteria | Verification |
| --- | --- | --- | --- |
| ENG-01 | [ ] | Concurrent bookings never overbook: available seats plus confirmed ticket quantities equal initial inventory plus added seats. | Overlapping HTTP requests on a real replica set; assert final database state. |
| ENG-02 | [ ] | Concurrent cancellations restore inventory at most once. | Overlapping HTTP requests; assert booking and inventory state. |
| ENG-03 | [ ] | Booking and cancellation roll back both records on a partial failure; a booking racing deletion never leaves an orphan. | Induce failure after the first write in each transaction; verify unchanged state. Exercise booking/deletion with overlapping requests. |
| ENG-04 | [ ] | Public registration does not accept elevated roles; a deliberate operator script provisions admins securely. | Role-escalation tests and documented provisioning verification. |
| ENG-05 | [ ] | Historical booking prices survive edits to the event price. | Book, reprice, and verify original unit price and total in history. |
| ENG-06 | [ ] | Guarded mutations reject unsafe integer inputs and prevent price or inventory arithmetic overflow. | Boundary tests with persisted state assertions. |

## Development sequence

1. **M0 — Documentation:** review the contributor rules, traceability, architecture, decisions, and ignore patterns. Commit only after approval.
2. **M1 — Foundation and CI:** initialize npm workspaces and quality tooling; configure the first Actions workflow and verify its real execution. Enable checks as their deliverables arrive; report suites that do not exist yet as pending.
3. **M2 — Authentication:** API-01 and API-02, followed by reusable authenticated/admin access tests.
4. **M3 — Events:** API-03 through API-07 and API-09. Cover creation, listing, and search before event administration. Introduce the deletion history guard when booking persistence becomes available, before treating API-07 as verified.
5. **M4 — Booking:** API-08 and API-10, including concurrent reservations, booking/deletion, rollback, and price history.
6. **M5 — Cancellation:** API-11, including ownership, repeat and concurrent cancellation, time boundaries, and rollback.
7. **M6 — UI design:** review layouts, component patterns, and interaction states before frontend implementation.
8. **M7 — Frontend and E2E:** build customer and admin flows in separate cycles, exercise them in Playwright, and verify real CI reports and artifacts.
9. **M8 — Release and submission:** review deployment configuration, release after checks and approval, verify the live app, and complete submission evidence.

Each testable behavior has its own RED and GREEN review and commit approvals. Refactoring is a separate stage only when it has a concrete purpose. Example milestone messages: `test(bookings): specify insufficient-seat rejection (RED)`, `feat(bookings): enforce seat capacity (GREEN)`, and, if the improvement is needed, `refactor(bookings): consolidate transaction error mapping`. See [AGENTS.md](../AGENTS.md) for push and attribution rules.
