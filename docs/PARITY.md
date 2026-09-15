# Parity with FuelSync

Fuelsync's `ARCHITECTURE.md` sets the bar. This is the honest state of Site
Journal against that bar, so nothing is a mystery.

Legend: **✅ done · ⚠️ partial / stubbed · ❌ deferred**

---

## Non-negotiables (fuelsync §2)

| Rule                                                                          | State | Notes |
| ----------------------------------------------------------------------------- | :---: | ----- |
| Cloud-agnostic — zero cloud-SDK imports                                       | ✅    | No `@aws-sdk`, `@vercel/*`, `@supabase/*`, `firebase`. Config via env only. |
| Multi-tenant isolation in the app layer                                       | ✅    | Every repo method takes `tenantId`. JWT claim is the source of truth. See tenant-isolation test. |
| Money as integer paise, timestamps UTC `timestamptz`                          | ✅    | `BigInt` paise in DB; `Prisma.Decimal` for quantities; `@db.Timestamptz(6)`. |
| Server-computed reconciliation                                                | ✅    | Closing stock, labour amount, variance bps computed server-side. Frontend renders only. |
| Append-only enforcement on audit rows                                         | ⚠️    | `audit_log` is only written (no update/delete endpoint), but not DB-enforced with a trigger. DPR children replaced only when status=draft (service-guarded). |
| Session = JWT RS256 from our backend                                          | ✅    | Access token in-memory. Refresh cookie httpOnly, SameSite=Lax, 30-day, rotated single-use. Hashed in DB, IP+UA bound. |
| Zod-validated at API boundary                                                 | ✅    | Every mutating endpoint has an explicit Zod schema. Errors mapped to 422 with details. |
| Tests co-located, one runner (Vitest)                                         | ✅    | Backend uses Vitest. Frontend Vitest wired (no tests yet). |
| Docker as the deployment artifact                                             | ✅    | Backend `Dockerfile` + frontend `Dockerfile` (multi-stage → nginx). |

---

## Tech stack (fuelsync §3)

| Layer               | Fuelsync                        | Site Journal                      |
| ------------------- | ------------------------------- | --------------------------------- |
| Frontend runtime    | Vite + React 18 + TS            | Vite + React 18 + TS ✅            |
| Styling             | Tailwind + Radix (shadcn subset)| Tailwind (custom components)     ⚠️ |
| Server state        | TanStack Query                  | TanStack Query ✅                  |
| Client state        | Zustand                         | Zustand ✅                         |
| Routing             | React Router v6                 | React Router v6 ✅                 |
| i18n                | i18next (en / hi / mr)          | i18next (en / hi / mr) ✅          |
| PWA                 | —                               | vite-plugin-pwa (installable) ✅   |
| Backend             | Fastify 4 + TS                  | Fastify 4 + TS ✅                  |
| ORM                 | Prisma                          | Prisma ✅                          |
| Validation          | Zod                             | Zod ✅                             |
| Auth                | @fastify/jwt (RS256) + argon2   | @fastify/jwt (RS256) + argon2 ✅   |
| Logging             | Pino (fastify built-in)         | Pino ✅                            |
| DB                  | Postgres 15                     | Postgres 14+ ✅                    |
| Package manager     | pnpm workspaces                 | pnpm workspaces ✅                 |
| Test runner         | Vitest                          | Vitest ✅                          |
| Container base      | node:20-alpine + nginx:alpine   | node:20-alpine + nginx:alpine ✅   |

---

## Backend structure (fuelsync §4 + §5)

| Concern                                                        | State | Notes |
| -------------------------------------------------------------- | :---: | ----- |
| `api/` route handlers — thin, validate → service → response    | ✅    |       |
| `services/` — framework-free business logic                    | ✅    | Never touches `req`/`reply`. |
| `repositories/` — Prisma access, tenantId first                | ✅    | 6 repos: user, refresh-token, site, dpr, dpr-photo, material, labour. |
| `middleware/` — request-id, auth, tenant, error mapper         | ✅    | `plugins/` — `request-id.ts`, `auth.ts`, `error.ts`. |
| `lib/` — pure helpers                                          | ✅    | money, dates, decimal, hash, errors, json. |
| Singleton `PrismaClient`                                       | ✅    | `src/prisma.ts` |
| Graceful shutdown                                              | ✅    | SIGINT/SIGTERM → `app.close()` + `prisma.$disconnect()`. |

---

## Auth model (fuelsync §6)

| Item                                                                | State | Notes |
| ------------------------------------------------------------------- | :---: | ----- |
| Password verify (argon2id, 3 iters, 64 MB, parallelism 4)           | ✅    | `src/lib/hash.ts` |
| Access token: RS256 JWT, 15 min TTL, `{sub, tenantId, role}`        | ✅    |       |
| Refresh token: opaque 64-byte, 30-day TTL, hashed in DB             | ✅    | Rotated single-use per fuelsync. |
| `httpOnly; SameSite=Lax; Secure` refresh cookie                     | ✅    | `Secure` disabled in dev over HTTP (env-driven). |
| `/auth/refresh` reads cookie, rotates, issues fresh access          | ✅    |       |
| `/auth/logout` clears DB row + cookie                               | ✅    |       |
| `/auth/jwks.json` public key endpoint                               | ❌    | Not published in v1 (frontend doesn't verify; API does). Trivial to add. |

---

## Multi-tenancy (fuelsync §7)

| Item                                                                       | State | Notes |
| -------------------------------------------------------------------------- | :---: | ----- |
| Every tenant-scoped row has `tenant_id uuid not null`                       | ✅    |       |
| Repository helpers enforce `tenantId` on every query                        | ✅    | Convention today (integration test verifies cross-tenant isolation). |
| Prisma extension that rejects queries without tenantId                      | ⚠️    | Not implemented; enforced at repo layer instead. Todo when we add a helper. |
| Postgres RLS as belt-and-braces                                             | ❌    | Deferred (fuelsync also defers). |

---

## Security posture (fuelsync §12)

| Item                                                     | State | Notes |
| -------------------------------------------------------- | :---: | ----- |
| Argon2id passwords, never logged / returned              | ✅    | DTO mapper strips `passwordHash`. |
| RS256 JWTs, short-lived                                  | ✅    | Keys generated by `scripts/gen-jwt-keys.sh`. |
| Refresh tokens hashed, single-use, IP+UA bound           | ✅    |       |
| Cookies `Secure; HttpOnly; SameSite=Lax`                 | ✅    | Secure off in dev over HTTP. |
| Zod at API boundary before business logic                | ✅    |       |
| Prod error responses omit stack traces                   | ✅    | `plugins/error.ts` maps to `{ error, code, requestId }`. |
| Rate limit on `/auth/*` (fuelsync: 10/min per IP)        | ✅    | Login: 10/min. Refresh: 30/min. Global cap: 300/min. Enforced in an integration test. |
| CORS from `CORS_ORIGIN` env — no `*`                     | ✅    |       |
| DTO mappers strip sensitive fields                       | ✅    |       |
| Upload validation (size, mime)                           | ✅    | 8 MB cap, `image/*` + PDF allow-list. Cross-tenant key rejection tested. |
| Audit log for auth + high-privilege actions              | ✅    | login, logout, dpr.submit, dpr.approved/rejected, user.create. |
| Secrets rotation via `kid` header + JWKS                 | ❌    | v2. |
| Passwordless / MFA                                       | ❌    | v2. |

---

## Observability (fuelsync §13)

| Item                                          | State | Notes |
| --------------------------------------------- | :---: | ----- |
| Structured JSON logs (Pino) to stdout         | ✅    | Pretty in dev, JSON in prod. |
| One line per request with requestId           | ✅    | `x-request-id` propagates in/out. |
| `/healthz` (liveness)                         | ✅    |       |
| `/readyz` (checks DB)                         | ✅    |       |
| `/metrics` Prometheus format                  | ❌    | Deferred (fuelsync also v2). |
| Unhandled error → log at error level          | ✅    |       |

---

## Testing (fuelsync §9)

| Layer                    | Fuelsync target                       | Site Journal state |
| ------------------------ | ------------------------------------- | ------------------ |
| Backend service unit     | ≥ 80 % for reconciliation / auth math | Money, dates, material math covered by unit tests (17 assertions). More to add. |
| Backend API integration  | Happy path + one auth fail per route  | 10-step integration test covers full DPR flow, tenant isolation, RBAC, rate-limit, cross-tenant photo key. |
| Frontend component       | Snapshot + interaction                | Not written yet ⚠️  |
| Frontend feature         | Behavior with MSW                     | Not written yet ⚠️  |
| E2E (Playwright)         | Deferred                              | Deferred ✅        |
| No mocking of Prisma     | Fresh Postgres per suite              | Fresh `site_journal_test` DB per `pnpm test` run ✅ |

Run: `pnpm test` (from repo root or `backend/`). 27 tests currently.

---

## Storage (fuelsync-style adapter)

| Item                                       | State | Notes |
| ------------------------------------------ | :---: | ----- |
| `StorageAdapter` interface                 | ✅    | `put/get/signedUrl`. |
| `LocalStorageAdapter` (dev)                | ✅    | Writes to `backend/.storage/<tenantId>/…`. Cross-tenant key access blocked at API. |
| `S3StorageAdapter` (prod)                  | ❌    | Interface is there; impl deferred. |

---

## Deployment (fuelsync §10)

| Item                                             | State | Notes |
| ------------------------------------------------ | :---: | ----- |
| Backend Dockerfile (node:20-alpine)              | ✅    |       |
| Frontend Dockerfile (multi-stage → nginx:alpine) | ✅    |       |
| docker-compose (Postgres for local)              | ✅    | Optional — user can also use Homebrew pg. |
| CI (lint + typecheck + test)                     | ❌    | GitHub Actions workflow not written yet. |
| ADRs for major decisions                         | ⚠️    | ARCHITECTURE.md is the single source; no separate `docs/adr/`. |

---

## Roadmap markers (fuelsync §14)

Debt is annotated inline as `// TODO(scope): …` and enumerated in
[`ROADMAP.md`](./ROADMAP.md). Modules v1.1+ (Indent/PO/GRN, Petty Cash, RA
Bills, Vendor Payments, Site P&L, Cashflow, Scorecard, BRS, Statutory, TA,
Monthly Close) are staged but not implemented — schema already accommodates.
