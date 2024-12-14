# Service Desk API

Backend API for a small organisation's service desk. Requesters raise
support tickets, support agents work them, and administrators manage users
and assignments.

Built with NestJS and TypeScript. The database layer uses PostgreSQL and
Prisma.

## Requirements

- Node.js 22.13.0 (see `.nvmrc`)
- npm 10
- Docker with Compose

## Install

```bash
npm install
```

## Run

```bash
npm run start:dev
```

The API listens on `http://localhost:3000` by default. Set `PORT` to change
it.

```bash
curl http://localhost:3000
```

## Scripts

| Command | Purpose |
|---|---|
| `npm run start:dev` | Run with watch mode |
| `npm run build` | Compile to `dist/` |
| `npm run start:prod` | Run the compiled build |
| `npm run lint` | Lint the source |
| `npm run format` | Format the source with Prettier |

This is a local development project. It is not deployed.
