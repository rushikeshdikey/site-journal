# Site Journal

Mobile-first, multi-tenant construction site management for Indian contractors.
See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for the canonical design.

## Stack

- **Frontend:** Vite + React + TypeScript, Tailwind, PWA
- **Backend:** Fastify + TypeScript, Prisma, Zod
- **DB:** PostgreSQL 14+
- **Package manager:** pnpm workspaces

## Local development

Prereqs on macOS:

```bash
brew install node@20 pnpm postgresql@14
brew services start postgresql@14
```

(Docker + `docker compose up db` works too — see `docker-compose.yml`. If you
use the Docker DB, point `DATABASE_URL` at `localhost:5433`.)

### First-time setup

```bash
# 1. install deps
pnpm install

# 2. generate JWT keys → into backend/.env
pnpm keys:gen >> backend/.env
# then open backend/.env and set DATABASE_URL etc. (see backend/.env.example)

# 3. create DB, run migrations, seed pilot tenant
pnpm db:setup
```

### Run

```bash
pnpm dev
# frontend  → http://localhost:5173
# backend   → http://localhost:4000
```

### Reset

```bash
pnpm db:reset   # drops + recreates the DB, re-runs migrations + seed
```

## Pilot login (from seed)

- **Owner** — `owner@anbuild.test` / `owner123`
- **Supervisor** — `supervisor@anbuild.test` / `supervisor123`

All three are scoped to tenant **A N Building Solutions** with three sites
seeded: **BS-07**, **BS-08**, **BS-09**.

## Testing

```bash
pnpm test
pnpm lint
pnpm typecheck
```

## Layout

```
backend/     Fastify + Prisma API
frontend/    Vite + React PWA
common/      Shared TS types
scripts/     dev-db, key generation
docs/        DATABASE.md, SECURITY.md, PILOT.md, ROADMAP.md
```
