# Eventora – Event Ticket Booking System

An Incubyte Software Craftsperson Apprentice assessment project.

Eventora is a full-stack event ticket booking application that allows customers to discover upcoming events, search and filter the event catalogue, reserve tickets, manage their bookings, and cancel eligible reservations. Administrators can manage events and ticket inventory through a dedicated administration dashboard.

The project emphasizes Test-Driven Development (TDD), clean code, secure authentication, data consistency, modular architecture, and automated quality checks.

## Features

### Customer Features

- User registration and JWT-based authentication.
- Browse upcoming events.
- Search events by name, venue, category, date range, and ticket price.
- Book multiple tickets based on availability.
- View personal booking history.
- Cancel eligible bookings and automatically restore available seats.
- Prevent booking of sold-out or past events.
- Responsive and accessible user interface.

### Administrator Features

- Role-based access control.
- Create, update, and delete events.
- Add available seats to existing events.
- Prevent duplicate event codes.
- Protect existing booking history.
- Manage events through a dedicated administration dashboard.

### Engineering Features

- Modular, feature-based architecture.
- Backend request validation and centralized error handling.
- MongoDB transactions for booking and inventory consistency.
- Secure password hashing using bcrypt.
- Automated backend, frontend, and end-to-end tests.
- GitHub Actions continuous integration.
- Incremental development using Red–Green–Refactor.

## Technology Stack

| Layer                  | Technologies                    |
| ---------------------- | ------------------------------- |
| Frontend               | React, TypeScript, Vite         |
| Styling                | HTML5, CSS3, Tailwind CSS       |
| Backend                | Node.js, Express.js, TypeScript |
| Database               | MongoDB, Mongoose               |
| Authentication         | JWT, bcrypt                     |
| Request Validation     | Zod                             |
| API Communication      | Axios, REST APIs                |
| Backend Testing        | Jest, Supertest                 |
| Frontend Testing       | Vitest, React Testing Library   |
| End-to-End Testing     | Playwright                      |
| Continuous Integration | GitHub Actions                  |
| Code Quality           | ESLint, Prettier                |
| Version Control        | Git, GitHub                     |

## Architecture

The application is organized as an npm workspace monorepo containing separate backend and frontend applications.

```text
event-ticket-booking-system/
├── apps/
│   ├── api/                 # Express backend
│   │   ├── src/
│   │   │   ├── auth/
│   │   │   ├── events/
│   │   │   ├── bookings/
│   │   │   ├── config/
│   │   │   ├── http/
│   │   │   ├── scripts/
│   │   │   ├── app.ts
│   │   │   └── server.ts
│   │   └── test/
│   └── web/                 # React frontend
│       └── src/
│           ├── auth/
│           ├── events/
│           ├── bookings/
│           ├── admin/
│           ├── api/
│           ├── shared/
│           └── ui/
├── e2e/                     # Playwright browser tests
├── docs/                    # Technical documentation
│   ├── screenshots/
│   └── evidence/
├── prompts/                 # AI conversation records
├── .github/workflows/       # Continuous integration
├── package.json
└── README.md
```

The backend follows a feature-based architecture in which related authentication, event management, and booking functionality is grouped together. This approach separates business domains and makes the implementation easier to maintain and test.

### Application Workflow

```text
React Frontend
       |
       | HTTP / REST API
       v
Express Backend
       |
       v
Authentication and Authorization
       |
       v
Request Validation
       |
       v
Business Logic
       |
       v
Mongoose / MongoDB
```

The backend remains the source of truth for validation, authorization, ticket availability, and booking eligibility.

## Prerequisites

- Node.js **24.18.0** (see [`.nvmrc`](.nvmrc)).
- npm **11.16.0**.
- MongoDB Atlas or a local MongoDB replica set.
- Git.
- Network access to the npm registry and MongoDB's official download host (`fastdl.mongodb.org`) for the first automated test run.

Automated tests start their own isolated MongoDB replica set and do not require an Atlas account or access to the application's development database.

## Installation and Local Setup

### 1. Clone the repository

```sh
git clone https://github.com/yashipandey10/event-ticket-booking-system.git
cd event-ticket-booking-system
```

### 2. Install dependencies

```sh
npm ci
```

Run commands from the repository root.

On Windows, use `npm.cmd` if PowerShell execution policy blocks the `npm.ps1` shim.

### 3. Configure environment variables

Create local environment files using the provided examples.

**Windows PowerShell:**

```powershell
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env
```

**Linux or macOS:**

```sh
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

Configure `apps/api/.env`:

```dotenv
PORT=3000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_generated_jwt_secret
```

Generate a unique JWT secret using:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

The JWT secret must contain at least 32 UTF-8 bytes.

Configure `apps/web/.env`:

```dotenv
API_PROXY_TARGET=http://127.0.0.1:3000
```

Never commit actual database credentials or JWT secrets to Git.

### 4. Configure MongoDB

The application requires a MongoDB deployment that supports transactions.

Two options are available:

- MongoDB Atlas.
- A locally configured MongoDB replica set.

MongoDB Atlas was used to run and verify the application during development.

For Atlas:

1. Create or select a MongoDB cluster.
2. Create a database user with appropriate database permissions.
3. Add your current IP address to the network access list.
4. Obtain the Node.js driver connection string.
5. Replace the username and password placeholders.
6. Specify a database name, such as `eventora`.
7. Set the connection string as `MONGODB_URI`.

Example connection string format:

```text
mongodb+srv://USERNAME:PASSWORD@CLUSTER_HOST/eventora?retryWrites=true&w=majority
```

Replace the example values with your own credentials. URL-encode special characters in the database password where necessary.

### 5. Start the application

```sh
npm run dev
```

This starts both the frontend and backend.

| Service  | Local URL             |
| -------- | --------------------- |
| Frontend | http://localhost:5173 |
| Backend  | http://localhost:3000 |

Vite proxies local `/api` requests to the Express backend.

The API logs its listening port after successfully connecting to MongoDB.

### Environment Variables

| Variable           | Workspace | Purpose                                 |
| ------------------ | --------- | --------------------------------------- |
| `PORT`             | API       | HTTP port, default `3000`               |
| `MONGODB_URI`      | API       | Required MongoDB connection string      |
| `JWT_SECRET`       | API       | Required server-only JWT signing secret |
| `API_PROXY_TARGET` | Web       | Optional development proxy target       |

## Administrator Provisioning

Public registration creates customer accounts only. Administrator accounts must be provisioned separately to prevent unauthorized privilege escalation.

First, build the API:

```sh
npm run build --workspace=apps/api
```

Ensure `MONGODB_URI` points to the intended database through the environment or `apps/api/.env`.

The provisioning command accepts a JSON object containing an email and password through standard input.

For PowerShell:

```powershell
& {
  $OutputEncoding = [System.Text.UTF8Encoding]::new($false)
  $email = Read-Host 'Administrator email'
  $securePassword = Read-Host 'Administrator password' -AsSecureString
  @{
    email = $email
    password = [System.Net.NetworkCredential]::new('', $securePassword).Password
  } | ConvertTo-Json -Compress | npm.cmd run provision-admin --workspace=apps/api
}
```

The command does not require `JWT_SECRET`.

It creates a new administrator and rejects an existing email without promoting or modifying the existing account.

After provisioning:

1. Open the application's login page.
2. Sign in using the administrator credentials.
3. Navigate to the Admin dashboard.
4. Create and manage events.

Administrator passwords should not be stored in repository files or command-line arguments.

## API Endpoints

### Authentication

| Method | Endpoint             | Access |
| ------ | -------------------- | ------ |
| POST   | `/api/auth/register` | Public |
| POST   | `/api/auth/login`    | Public |

### Events

| Method | Endpoint                    | Access        |
| ------ | --------------------------- | ------------- |
| GET    | `/api/events`               | Authenticated |
| GET    | `/api/events/search`        | Authenticated |
| POST   | `/api/events`               | Administrator |
| PUT    | `/api/events/:id`           | Administrator |
| DELETE | `/api/events/:id`           | Administrator |
| POST   | `/api/events/:id/add-seats` | Administrator |

### Bookings

| Method | Endpoint                   | Access                 |
| ------ | -------------------------- | ---------------------- |
| POST   | `/api/events/:id/book`     | Authenticated customer |
| GET    | `/api/bookings/me`         | Authenticated customer |
| POST   | `/api/bookings/:id/cancel` | Booking owner          |

See the [API contract](docs/api.md) for detailed request payloads, responses, access requirements, and error handling.

## Authentication API Examples

### Register a customer

```http
POST /api/auth/register
Content-Type: application/json

{
  "email": "Demo@Example.test",
  "password": "fixture passphrase"
}
```

Successful registration returns `201 Created`.

Example response:

```json
{
  "user": {
    "id": "507f1f77bcf86cd799439011",
    "email": "demo@example.test",
    "role": "customer"
  }
}
```

Emails are trimmed and lowercased. Passwords are not trimmed and must be at least eight characters and at most 72 UTF-8 bytes.

Duplicate normalized email addresses return `409 Conflict`. Malformed input returns `400`, oversized JSON requests return `413`, and a submitted role field is rejected.

### Login

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "demo@example.test",
  "password": "fixture passphrase"
}
```

Successful login returns `200 OK`.

Example response:

```json
{
  "token": "<signed JWT>",
  "tokenType": "Bearer",
  "expiresIn": 900,
  "user": {
    "id": "507f1f77bcf86cd799439011",
    "email": "demo@example.test",
    "role": "customer"
  }
}
```

An incorrect password or unknown email returns `401 Unauthorized` with a generic error message.

### Protected Requests

Protected routes require:

```http
Authorization: Bearer <token>
```

Authentication middleware verifies the JWT and retrieves the current user role from MongoDB.

Missing or invalid authentication returns `401`. Authenticated customers attempting administrator-only operations receive `403`.

### Book Tickets

```http
POST /api/events/:id/book
Authorization: Bearer <token>
Content-Type: application/json

{
  "tickets": 2
}
```

### Add Available Seats

```http
POST /api/events/:id/add-seats
Authorization: Bearer <admin-token>
Content-Type: application/json

{
  "seats": 50
}
```

## Business Rules

### Event Management

- Each event has a unique event code.
- Duplicate event codes are rejected.
- Invalid event data is rejected through backend validation.
- Event deletion is restricted when booking history exists.
- Seat inventory is managed through dedicated operations.

### Ticket Booking

- The requested ticket quantity must be a positive integer.
- Tickets cannot be booked for events that have already started.
- Customers cannot book more tickets than the available inventory.
- Invalid booking requests do not modify seat availability.
- Successful bookings store the customer, event, ticket quantity, total price, booking time, and status.
- Booking prices reflect the event price at the time of reservation.

### Cancellation

- Only the booking owner can cancel a booking.
- Cancellation is permitted only before the event starts.
- Cancelled bookings cannot be cancelled repeatedly.
- Successful cancellation restores the reserved seats.
- Booking history is preserved.

MongoDB transactions ensure that booking creation, cancellation, and inventory updates remain consistent.

## Application Screenshots

### Registration

![Registration Page](docs/screenshots/register.png)

### Login

![Login Page](docs/screenshots/login.png)

### Event Discovery Dashboard

![Event Dashboard](docs/screenshots/dashboard.png)

### Search and Filtering

![Search and Filtering](docs/screenshots/search.png)

### Ticket Booking

![Ticket Booking](docs/screenshots/booking.png)

### My Bookings

![My Bookings](docs/screenshots/my-bookings.png)

### Booking Cancellation

![Booking Cancellation](docs/screenshots/cancellation.png)

### Administrator Dashboard

![Administrator Dashboard](docs/screenshots/admin.png)

## Test-Driven Development

The project was developed incrementally using the Red–Green–Refactor approach.

### Red

Write a failing test to define the expected functionality or business rule before implementing it.

### Green

Implement the functionality required to satisfy the failing test.

### Refactor

Improve code organization, readability, and maintainability while preserving behavior.

The Git commit history documents the incremental implementation, failing tests, feature development, and subsequent improvements.

TDD was applied across authentication, event management, search, booking, cancellation, authorization, and frontend functionality.

## Running Automated Tests

Execute the following commands from the repository root:

```sh
npm run lint
npm run format:check
npm run typecheck
npm test
npm run coverage
npm run build
```

To run backend tests independently:

```sh
npm test --workspace=apps/api
```

To run frontend tests independently:

```sh
npm test --workspace=apps/web
```

To run end-to-end browser tests:

```sh
npx playwright install chromium
npm run test:e2e
```

### Test Database

The backend test fixture downloads and caches a pinned MongoDB 8.0.26 binary on its first run.

It starts an isolated replica set on an available loopback port, uses a temporary data directory, and stops after the test suite completes.

Automated tests do not connect to the application's development database or use its `MONGODB_URI`.

Jest uses Node's `--experimental-vm-modules` option because the MongoDB driver uses dynamic imports.

### Windows Compatibility

If Windows Application Control or another local security policy prevents the downloaded MongoDB binary from running, an already installed, approved MongoDB executable can be used instead.

For example, with MongoDB 9.0.2:

```powershell
$env:MONGOMS_SYSTEM_BINARY = 'C:\Program Files\MongoDB\Server\9.0\bin\mongod.exe'
$env:MONGOMS_VERSION = '9.0.2'
npm.cmd test
```

The test fixture continues to use an isolated replica set rather than the installed MongoDB service.

## Test Results

The backend and frontend automated tests passed locally. All three Playwright browser tests passed in the successful GitHub Actions run.

| Test Suite                                  |  Passed | Failed |
| ------------------------------------------- | ------: | -----: |
| Backend – Jest and Supertest                |      98 |      0 |
| Frontend – Vitest and React Testing Library |      20 |      0 |
| End-to-End – Playwright                     |       3 |      0 |
| **Total**                                   | **121** |  **0** |

### Code Coverage

| Metric     | Backend | Frontend |
| ---------- | ------: | -------: |
| Statements |  83.80% |   90.74% |
| Branches   |  82.48% |   85.89% |
| Functions  |  87.71% |   92.37% |
| Lines      |  84.92% |   93.01% |

Coverage figures are from the local coverage run.

### Test Coverage Areas

- Customer registration and login.
- Duplicate account prevention.
- JWT authentication.
- Administrator authorization.
- Event creation, modification, and deletion.
- Event search and filtering.
- Duplicate event code prevention.
- Ticket quantity validation.
- Insufficient seat availability.
- Concurrent booking requests.
- Booking history.
- Booking cancellation.
- Inventory restoration and consistency.
- Customer interface interactions.
- Administrator interface interactions.

### End-to-End Tests

The Playwright suite verifies three browser scenarios:

1. Application favicon availability.
2. Customer registration, event discovery, booking, and cancellation with inventory updates.
3. Administrator event creation, editing, seat addition, and deletion.

### Test Reports

Running `npm run coverage` generates JSON test reports, LCOV files, and coverage summaries under:

```text
apps/api/coverage/
apps/web/coverage/
```

The GitHub Actions workflow also uploads test coverage and browser test reports.

Final test evidence is available through the GitHub Actions workflow and the repository's `docs/evidence/` directory when saved locally.

[View GitHub Actions Results](https://github.com/yashipandey10/event-ticket-booking-system/actions)

## Continuous Integration

GitHub Actions is configured for pushes to `main` and pull requests targeting `main`.

The workflow runs on Ubuntu 24.04, uses the Node.js version pinned in `.nvmrc`, and caches npm downloads using the root lockfile.

The pipeline verifies:

- Dependency installation.
- Prettier formatting.
- ESLint checks.
- TypeScript type checking.
- Backend and frontend automated tests.
- Code coverage.
- Production builds.
- Playwright end-to-end browser tests.

The test database is provisioned automatically without requiring external database credentials.

The workflow uploads the following artifacts:

- `test-and-coverage-reports`
- `browser-test-reports`

Artifacts are retained for 14 days.

The CI workflow performs automated quality verification and does not deploy the application.

[View CI Configuration](.github/workflows/ci.yml)

## Engineering Decisions

### Modular Architecture

Feature-based modules group related business functionality together, reducing unnecessary dependencies and improving maintainability.

### Server-Side Validation

The backend enforces business rules independently of frontend validation. This prevents invalid or unauthorized requests from bypassing the user interface.

### Transaction-Based Inventory Management

MongoDB transactions maintain consistency between booking records and available ticket inventory.

This is particularly important when multiple customers attempt to reserve tickets concurrently.

### Integer-Based Price Storage

Ticket prices are stored in integer minor units to avoid floating-point calculation errors.

### Role-Based Authorization

Customer registration cannot create administrator accounts. Administrator provisioning is handled through a separate operator command.

### Security

Passwords are hashed using bcrypt, protected operations require JWT authentication, and database credentials and signing secrets are stored in environment variables.

### Booking History Preservation

Events with existing booking history are protected against deletion to preserve historical booking records.

### Isolated Testing

Automated tests operate against temporary databases instead of the application's development database. This makes the tests repeatable and prevents test execution from modifying development data.

## My AI Usage

### AI Tools Used

- OpenCode
- ChatGPT

### How I Used AI

I used AI-assisted development throughout the project for requirement analysis, implementation planning, code generation, test development, debugging, code review, and documentation.

OpenCode assisted with backend and frontend implementation, developing automated tests, organizing the project structure, and establishing the continuous integration pipeline.

ChatGPT assisted with reviewing implementation decisions, troubleshooting development environment issues, investigating browser test failures, configuring MongoDB Atlas, and preparing the submission documentation.

### My Contribution

I reviewed the implementation and participated in decisions regarding the technology stack, application requirements, development workflow, and project organization.

I executed automated tests, reviewed test results, investigated failures, configured the local development environment, and verified the application.

I also configured MongoDB Atlas, provisioned an administrator account, created sample events, captured application screenshots, managed Git commits, and reviewed GitHub Actions results.

AI assistance was substantial throughout the development process, including implementation and test generation.

### Challenges and Debugging

One challenge involved running automated MongoDB tests on Windows, where the downloaded MongoDB executable was blocked by the local execution environment.

I addressed this by configuring the test fixture to use an approved MongoDB executable already installed on my system.

Another challenge occurred during the end-to-end customer registration test. The test failed to locate the registration success message.

I investigated the GitHub Actions logs, reviewed the registration implementation and test fixtures, and used the browser test report to investigate the failure.

The registration test was updated to verify navigation and form input values before submission. The subsequent GitHub Actions run passed.

These experiences demonstrated the importance of investigating actual failures rather than removing assertions or assuming that AI-generated code is automatically correct.

### What I Learned

This project helped me understand the practical application of:

- Test-Driven Development.
- Incremental software development.
- Clean code and modular architecture.
- Transaction-based inventory management.
- Authentication and role-based authorization.
- Automated testing and continuous integration.
- Debugging through test reports and application behavior.

My main learning was that AI can accelerate development, but its output still needs to be reviewed and verified. Understanding the implementation, testing business rules, and validating application behavior remain essential engineering responsibilities.

### AI Conversation History

AI conversation records and supporting references are maintained in the [`prompts/`](prompts/) directory.

AI-assisted commits include co-author attribution to provide transparency regarding AI involvement.

## Production Build

Build both applications:

```sh
npm run build
```

Start the production backend locally:

```sh
npm run start --workspace=apps/api
```

In another terminal, preview the frontend build:

```sh
npm run preview --workspace=apps/web
```

The required environment variables must be configured before starting the backend.

## Deployment Status

The application has been configured and tested locally with MongoDB Atlas as the database.

Public deployment of the frontend and backend has not been performed.

The repository includes local setup instructions, environment variable examples, automated tests, application screenshots, and continuous integration configuration to support evaluation.

## Additional Documentation

- [API Contract](docs/api.md)
- [Architecture](docs/architecture.md)
- [Engineering Decisions](docs/decisions.md)
- [Requirements Checklist](docs/requirements.md)
- [Application Screenshots](docs/screenshots/)
- [GitHub Actions](https://github.com/yashipandey10/event-ticket-booking-system/actions)
- [AI Conversation Records](prompts/)

## Author

**Yashi Pandey**

Developed as part of the Incubyte Software Craftsperson Apprentice assessment.
