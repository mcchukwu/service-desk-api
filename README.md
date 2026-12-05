# Service Desk API

Backend API for a small organisation's service desk. Requesters raise
support tickets, support agents work them, and administrators manage users
and assignments.

The API covers ticket creation, filtering and pagination, assignment,
priority and status changes through a restricted state machine, comments,
and an audit trail with a per-ticket history endpoint.

Built with NestJS 10, TypeScript, Prisma and PostgreSQL.

## Requirements

- Node.js 22.13.0 (see `.nvmrc`)
- npm 10
- Docker with Compose

## Install

```bash
cp .env.example .env
npm ci
```

Set a long random `JWT_SECRET` in `.env` before starting the API.

```bash
docker compose up -d
npm run db:deploy
npm run db:seed
npm run start:dev
```

`db:deploy` applies the migrations in `prisma/migrations`. For schema work,
`npm run db:migrate` creates a new migration and regenerates the Prisma
client. `db:seed` replaces all users, tickets, comments and audit entries
with the sample data described below.

The API listens on `http://localhost:3000` by default. Set `PORT` to change
it.

```bash
curl http://localhost:3000
```

## Environment

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string used by Prisma |
| `POSTGRES_USER` | Database user for Docker Compose |
| `POSTGRES_PASSWORD` | Database password for Docker Compose |
| `POSTGRES_DB` | Database name for Docker Compose |
| `PORT` | HTTP port, default `3000` |
| `JWT_SECRET` | Signing secret for access tokens |
| `JWT_EXPIRES_IN` | Token lifetime, default `1h` |

The example values in `.env.example` are for local development only.

## Sample data

`npm run db:seed` creates five fictional accounts and five tickets. Every
account uses the password `Password123!`.

| Email | Role |
|---|---|
| `admin@service-desk.test` | Administrator |
| `agent@service-desk.test` | Support agent |
| `agent2@service-desk.test` | Support agent |
| `requester@service-desk.test` | Requester |
| `requester2@service-desk.test` | Requester |

The tickets cover the open, in-progress, resolved and closed statuses, with
comments and audit entries. `prisma migrate reset` also runs the seed after
it rebuilds the database. The accounts and tickets are sample data; do not
reuse the password outside a local database.

## API documentation

Swagger UI is served at `/docs` and the OpenAPI document at `/docs-json`
once the API is running.

## Endpoints

All routes except `/`, `/auth/register` and `/auth/login` require a bearer
token. `GET /auth/profile` and the ticket routes load the account from the
database on every request, so a role change or deleted account takes effect
immediately.

| Method | Path | Access | Purpose |
|---|---|---|---|
| `GET` | `/` | Public | Service name and version |
| `POST` | `/auth/register` | Public | Create a requester account |
| `POST` | `/auth/login` | Public | Return an access token and the user |
| `GET` | `/auth/profile` | Authenticated | Read the current account |
| `GET` | `/users` | Admin | List users |
| `GET` | `/users/:id` | Admin | Read one user |
| `PATCH` | `/users/:id/role` | Admin | Change a role; not your own or while tickets are assigned |
| `POST` | `/tickets` | Authenticated | Raise a ticket as the current user |
| `GET` | `/tickets` | Authenticated | List visible tickets |
| `GET` | `/tickets/:id` | Authenticated | Read one visible ticket |
| `PATCH` | `/tickets/:id` | Authenticated | Edit the title or description |
| `PATCH` | `/tickets/:id/assign` | Agent, admin | Assign an agent or send `null` to unassign |
| `PATCH` | `/tickets/:id/priority` | Agent, admin | Change the priority |
| `PATCH` | `/tickets/:id/status` | Agent, admin | Move through the status machine |
| `GET` | `/tickets/:id/history` | Authenticated | Read the audit trail, newest first |
| `POST` | `/tickets/:ticketId/comments` | Authenticated | Add a comment |
| `GET` | `/tickets/:ticketId/comments` | Authenticated | List comments, oldest first |

### Access rules

Requesters see and edit only their own tickets and the comments and history
attached to them. A ticket or comment list they do not own returns `404`,
not `403`, so another ticket's id is not confirmed. Agents and administrators
see every ticket and can assign, prioritise and change status. Agent and
admin accounts may also raise tickets; the requester is the account that
created it.

Only administrators reach `/users`. An administrator cannot change their own
role.

### Ticket fields

- `title`: 1 to 150 characters
- `description`: 1 to 5000 characters
- `priority`: `LOW`, `MEDIUM`, `HIGH` or `URGENT` (default `MEDIUM`)
- `status`: `OPEN`, `IN_PROGRESS`, `WAITING`, `RESOLVED` or `CLOSED`
  (default `OPEN`)

Requesters choose a priority when they raise a ticket and can edit the
title and description. Only agents and administrators can change the
priority or status afterwards.

### Status transitions

| From | Allowed next |
|---|---|
| `OPEN` | `IN_PROGRESS`, `WAITING`, `RESOLVED` |
| `IN_PROGRESS` | `WAITING`, `RESOLVED` |
| `WAITING` | `IN_PROGRESS`, `RESOLVED` |
| `RESOLVED` | `CLOSED`, `OPEN` |
| `CLOSED` | `OPEN` |

A same-status request or a skipped step returns `400` with the allowed
transitions for the current status.

### Filtering and pagination

`GET /tickets` accepts:

| Parameter | Meaning |
|---|---|
| `status` | Exact status |
| `priority` | Exact priority |
| `assigneeId` | Assigned agent or admin id |
| `q` | Case-insensitive search over the title and description |
| `page` | Page number, default `1` |
| `limit` | Page size, default `20`, maximum `100` |

The response is `{ "data": [...], "meta": { "page", "limit", "total", "totalPages" } }`.
Requester scoping is applied before every filter. Unknown parameters and
invalid enum, uuid or pagination values return `400`.

Assignees must be an agent or an administrator. Assigning a requester or an
unknown user returns `400` or `404`.

## Comments and history

Comments belong to a ticket and its author. The content is 1 to 2000
characters and is trimmed. The author is always the authenticated user; any
author id in the request body is rejected.

Every ticket change writes an audit entry in the same transaction as the
ticket update:

- `CREATED` when a ticket is raised
- `UPDATED` for each changed title or description, with the old and new text
- `ASSIGNED` with the old and new assignee names, or `null` when unassigned
- `PRIORITY_CHANGED` with both priorities
- `STATUS_CHANGED` with both statuses

`GET /tickets/:id/history` returns the entries newest first. A no-op edit,
assigning the same agent or setting the same priority does not add an entry.
Ticket changes take a row lock before validating, so concurrent transitions
are checked against the committed status.

## Errors

Error responses use one shape:

```json
{
  "statusCode": 404,
  "error": "Not Found",
  "message": "Ticket not found",
  "path": "/tickets/00000000-0000-4000-8000-000000000000",
  "requestId": "3f2c6a4e-6b1f-4d54-a6b8-8fbd2f8f0f3a",
  "timestamp": "2025-02-14T09:30:00.000Z"
}
```

Validation errors carry an array of messages in `message`.

| Status | Used for |
|---|---|
| `400` | Validation, invalid uuid, invalid transition, malformed JSON |
| `401` | Missing, malformed or expired token, bad credentials |
| `403` | A role that cannot perform the action |
| `404` | Missing records and records outside a requester's scope |
| `409` | Duplicate email, or a database constraint conflict |
| `413` | Request body over 100 KB |
| `500` | Unhandled failure; the message is not exposed |

## Logging

Logs are written as one JSON object per line. HTTP lines include the request
id, method, path, status, duration and the authenticated user id. Request
bodies, query strings, headers, tokens and passwords are not logged. Every
response carries an `x-request-id` header and the same id appears in the
error body, so a response can be matched to its log line.

## Scripts

| Command | Purpose |
|---|---|
| `npm run start:dev` | Run with watch mode |
| `npm run build` | Compile to `dist/` |
| `npm run start:prod` | Run the compiled build |
| `npm run lint` | Lint the source |
| `npm run format` | Format the source with Prettier |
| `npm run db:deploy` | Apply the existing migrations |
| `npm run db:migrate` | Create and apply a development migration |
| `npm run db:seed` | Replace the data with the sample set |
| `npm run db:studio` | Open Prisma Studio |
| `npm run db:validate` | Validate the Prisma schema |

## Continuous integration

`.github/workflows/ci.yml` runs on pushes and pull requests to `main`. It
starts PostgreSQL 17.2, then installs, generates the Prisma client, lints,
builds, validates the schema, applies the migrations and runs the seed.

## Limitations

- The stack is pinned to versions published on or before the project's
  reference date. `npm audit --omit=dev` reports 12 known advisories
  (3 moderate, 9 high) in the Nest 10 / Express 4 tree, lodash and js-yaml;
  they are fixed only in later majors. The pins are intentional.
- This is a local development project. It is not deployed.
- Access tokens expire after `JWT_EXPIRES_IN` (one hour by default). There
  are no refresh tokens or revoked-token list.
- Comments and ticket history are returned in full, without pagination.
- There is no rate limiting and no file upload. Request bodies are limited
  to 100 KB.
- The repository does not include an automated test suite.
- The sample accounts and password are for local use only.

Stop the database with `docker compose down`. Data stays in the
`service-desk-data` volume; `docker compose down -v` removes it.
