# Event Ticket Booking System

An Incubyte Software Craftsperson Apprentice assessment project for reserving tickets to upcoming events. Registration, login, and server-side access controls are implemented. Event search, booking history, cancellation, and event administration are planned. The web app still renders its initial shell.

## Prerequisites

- Node.js **24.18.0** (see [`.nvmrc`](.nvmrc)) and npm **11.16.0**.
- Network access to the npm registry and MongoDB's official download host (`fastdl.mongodb.org`) for the first test run.
- A reachable MongoDB instance for running the API. Automated tests start their own replica set and do not require a running service, Atlas account, or database credentials.

## Install and verify

Run commands from the repository root. Use `npm.cmd` in PowerShell if the local execution policy blocks the `npm.ps1` shim.

```sh
npm ci
npm run lint
npm run format:check
npm run typecheck
npm test
npm run coverage
npm run build
```

Use `npm test --workspace=apps/api` or `npm test --workspace=apps/web` to run one workspace. To list discovered tests without running them, use `npm test --workspace=apps/api -- --listTests` (Jest) or `npm exec --workspace=apps/web -- vitest list` (Vitest).

Tests cover registration, login, bearer authentication, admin authorization, operator provisioning, and the Express, MongoDB, and React infrastructure. The backend fixture downloads and caches a pinned MongoDB 8.0.26 binary on first use, binds to loopback, uses a temporary data directory, and stops after the suite. Allow time and disk space for the Windows archive, which is about 800 MB. Jest runs with Node's `--experimental-vm-modules` option because the MongoDB driver uses dynamic imports.

If Windows Application Control or another local policy prevents the downloaded binary from running, use an already installed, approved `mongod` executable. Set `MONGOMS_SYSTEM_BINARY` to its path and `MONGOMS_VERSION` to its actual version. For example, with MongoDB 9.0.2 installed at the default Windows location:

```powershell
$env:MONGOMS_SYSTEM_BINARY = 'C:\Program Files\MongoDB\Server\9.0\bin\mongod.exe'
$env:MONGOMS_VERSION = '9.0.2'
npm.cmd test
```

The fixture still starts a fresh replica set on an available local port. It does not connect to the installed service or read `MONGODB_URI`.

`npm run coverage` writes JSON test reports, LCOV, and coverage summaries under `apps/api/coverage/` and `apps/web/coverage/`. Reviewed final reports can be saved under `docs/evidence/`.

## Continuous integration

[CI](.github/workflows/ci.yml) is configured for pushes to `main` and pull requests targeting `main`. It runs on Ubuntu 24.04 with Node pinned by `.nvmrc`, and caches npm downloads using the root lockfile. To run the same quality commands locally:

```sh
npm ci
npm run format:check
npm run lint
npm run typecheck
npm run coverage
npm run build
```

`npm run coverage` runs Jest and Vitest once each and produces both test and coverage reports. The test step has a 12-minute limit, including the first download of the pinned Linux `mongod` from `fastdl.mongodb.org`. The existing fixture starts its own loopback replica set using temporary data; CI needs no database credentials or system-binary override.

When tests run, CI attempts to upload the available reports as `test-and-coverage-reports`, including after test failures. Mandatory commands fail the job on a nonzero exit. Reports are retained for 14 days. The [first hosted run](https://github.com/yashipandey10/event-ticket-booking-system/actions/runs/49082750579) passed and uploaded the [foundation report artifact](https://github.com/yashipandey10/event-ticket-booking-system/actions/runs/49082750579/artifacts/16663017478).

## Run locally

1. Start a local MongoDB instance (use a replica set when working on transaction-backed features). Copy [`apps/api/.env.example`](apps/api/.env.example) to `apps/api/.env`. Set `MONGODB_URI` for your local setup and set `JWT_SECRET` to a unique, randomly generated secret of at least 32 UTF-8 bytes.
2. Optionally copy [`apps/web/.env.example`](apps/web/.env.example) to `apps/web/.env` and set `API_PROXY_TARGET` if the API runs somewhere other than `http://127.0.0.1:3000`.
3. Run `npm run dev` from the root. The API listens on port 3000 by default and Vite normally serves the web app at `http://localhost:5173`. Vite proxies local `/api` requests. The API currently has no health endpoint; it logs its listening port after connecting to MongoDB.

To build and run the production entry points locally:

```sh
npm run build
npm run start --workspace=apps/api
```

In another terminal, `npm run preview --workspace=apps/web` serves the built frontend as a local preview. The CI workflow does not deploy it.

| Variable           | Workspace | Purpose                                                                                            |
| ------------------ | --------- | -------------------------------------------------------------------------------------------------- |
| `PORT`             | API       | Optional HTTP port, default `3000`.                                                                |
| `MONGODB_URI`      | API       | Required database URI for server startup. The example points at local MongoDB without credentials. |
| `JWT_SECRET`       | API       | Required server-only signing secret. Keep it outside Git and away from frontend configuration.     |
| `API_PROXY_TARGET` | Web       | Optional Vite development proxy target, default `http://127.0.0.1:3000`.                           |

## Authentication API

Send JSON with `Content-Type: application/json`. Both routes take only `email` and `password`; examples below use fixture values. Emails are trimmed and lowercased. Passwords are not trimmed and must be at least eight characters and at most 72 UTF-8 bytes.

```http
POST /api/auth/register
Content-Type: application/json

{"email":"Demo@Example.test","password":"fixture passphrase"}
```

A successful registration returns `201`; malformed input returns `400`, a normalized duplicate returns `409`, and an oversized JSON request returns `413`. A submitted `role` field is rejected.

```json
{
  "user": {
    "id": "507f1f77bcf86cd799439011",
    "email": "demo@example.test",
    "role": "customer"
  }
}
```

```http
POST /api/auth/login
Content-Type: application/json

{"email":"demo@example.test","password":"fixture passphrase"}
```

Successful login returns `200`. An incorrect password and an unknown email both return `401` with `{"error":"Invalid email or password"}`.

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

Protected routes, when added, will take `Authorization: Bearer <token>`. Middleware reads the current role from MongoDB; missing or invalid authentication returns `401`, and authenticated customers are denied admin access with `403`. There are no public middleware test routes.

### Provision an administrator

Build the API first with `npm run build --workspace=apps/api`. On an authorized operator machine set `MONGODB_URI` for the intended database (via the environment or `apps/api/.env`). Pipe one JSON object containing `email` and `password` from a protected input into `npm run provision-admin --workspace=apps/api`. The command does not require `JWT_SECRET`. Do not put the password in command-line arguments or a repository file.

For example, in PowerShell:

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

The command inserts a new administrator and fails on an existing email without promoting or changing the account. The administrator uses the same login endpoint as a customer.

See [architecture](docs/architecture.md), [engineering decisions](docs/decisions.md), and the [requirements checklist](docs/requirements.md).
