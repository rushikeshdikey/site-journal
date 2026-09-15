# Site Journal — Architecture

> **Read this first.** Every file, module, and deployment decision must be
> consistent with what's written here. If code and this doc disagree, this doc
> wins — update the code, or update this doc first and then the code.

---

## 1. What we're building

A production-grade site management app for Indian construction firms. Site
supervisors enter the day's work on a phone (English / हिन्दी / मराठी). Owners
and Site Directors approve entries and see reconciled numbers on the same
responsive web app.

Modelled on the paper flow used by **A N Building Solutions** (MSRTC works
contractor, Nagpur — pilot tenant with sites BS-07, BS-08, BS-09). The paper
workbook has 14 sheets; v1 covers the three the supervisor touches every day
and the approval flow above him.

**Mobile-first responsive web.** No native app. Installable as a PWA.

---

## 2. Non-negotiables

1. **Mobile-first UI.** All screens are designed for a 360 px phone viewport
   first, then scale up. Bottom-nav on phone, side-nav on desktop. Touch
   targets ≥ 44 px. No horizontal scroll on any screen except deliberate data
   tables. Tested in Chrome DevTools device emulation before merge.
2. **Cloud-agnostic by construction.** Application code has zero cloud-SDK
   imports (`@vercel/*`, `@aws-sdk/*`, `@supabase/*`, `firebase`, etc.). All
   cloud coupling lives in configuration (env vars) or Docker orchestration.
   Moving hosts is a redeploy, not a rewrite.
3. **Multi-tenant isolation lives in the application layer.** Every DB query
   is scoped by `tenantId` in a repository helper. Postgres RLS is a later
   defense-in-depth layer — not the primary boundary.
4. **Money and time have one representation.** INR stored as integer **paise**
   (never floats). Timestamps stored as UTC `timestamptz`. Display is IST
   (`Asia/Kolkata`) with Indian numbering (`1,00,000`).
5. **Server-computed totals.** Closing stock, muster totals, variance %,
   ageing buckets, margins — all computed server-side. Frontend never fudges
   the number.
6. **Every write goes through a Zod-validated schema at the API boundary.**
   No trusting request bodies.
7. **Storage is behind an adapter.** `StorageAdapter` interface with a local
   filesystem impl for dev and an S3-compatible impl for prod. Business code
   never imports an SDK.
8. **Audit-heavy tables are append-only.** DPR submissions, approvals,
   material transactions, labour entries — every mutation writes a row, no
   in-place edits after approval. Enforced by service-layer rules and DB
   constraints.
9. **Session is JWT (RS256), issued by our backend.** Access token in memory,
   refresh token in `httpOnly; SameSite=Lax; Secure` cookie.
10. **Tests co-located with code, one runner: Vitest.** Backend and frontend.
11. **Docker is the deployment artifact.** Same image runs on any container
    host. Local dev also works without Docker via a Homebrew Postgres fallback
    (see README).

---

## 3. Tech stack

| Layer              | Choice                                                 | Version                |
| ------------------ | ------------------------------------------------------ | ---------------------- |
| Frontend runtime   | Vite + React + TypeScript                              | React 18, Vite 5       |
| Frontend styling   | Tailwind CSS + Radix primitives (shadcn/ui subset)     | Tailwind 3             |
| Frontend state     | TanStack Query (server) + Zustand (client)             | latest stable          |
| Frontend routing   | React Router                                           | v6                     |
| Frontend i18n      | i18next + react-i18next                                | latest stable          |
| Frontend PWA       | vite-plugin-pwa (workbox)                              | latest stable          |
| Backend runtime    | Node.js + Fastify + TypeScript                         | Node 20 LTS, Fastify 4 |
| Backend ORM        | Prisma                                                 | latest stable          |
| Backend validation | Zod                                                    | latest stable          |
| Backend auth       | `@fastify/jwt` (RS256) + `argon2` (password hashing)   | —                      |
| Backend logging    | Pino (built into Fastify)                              | —                      |
| Database           | PostgreSQL                                             | 14+                    |
| Package manager    | pnpm workspaces                                        | 9.x                    |
| Test runner        | Vitest                                                 | latest                 |
| Formatter          | Prettier                                               | latest                 |
| Linter             | ESLint (typescript-eslint)                             | latest                 |
| Container base     | `node:20-alpine` (backend) · `nginx:alpine` (frontend) | —                      |

**Deliberately absent:** Redux, Redux Toolkit, GraphQL, tRPC, Next.js,
Supabase JS SDK, Firebase, any cloud SDK. Add later only with justification
in an ADR.

---

## 4. Repository layout

```
site-journal/
├── ARCHITECTURE.md              ← this file
├── README.md                    Setup + local dev instructions
├── package.json                 Workspace root — scripts only, no deps
├── pnpm-workspace.yaml
├── tsconfig.base.json           Shared TS compiler options
├── .eslintrc.cjs
├── .prettierrc
├── .env.example
├── docker-compose.yml           Optional local dev (Postgres in a container)
│
├── backend/                     Fastify API server
│   ├── src/
│   │   ├── api/                 Route handlers. Thin — validate, call service, format response.
│   │   │   ├── auth/            /auth/login, /auth/refresh, /auth/logout, /auth/me
│   │   │   ├── tenants/         /tenants (owner-only)
│   │   │   ├── users/           /users (owner-only)
│   │   │   ├── sites/           /sites CRUD
│   │   │   ├── dpr/             /dpr CRUD + /dpr/:id/submit + /dpr/:id/approve
│   │   │   ├── materials/       /materials/items, /materials/transactions, /materials/verifications
│   │   │   ├── labour/          /labour/entries, /labour/contractor-bills
│   │   │   ├── uploads/         /uploads (photo/challan)
│   │   │   └── health/          /healthz, /readyz
│   │   ├── services/            Business logic. Framework-free — no `req`, no `reply`.
│   │   │   ├── auth.service.ts
│   │   │   ├── dpr.service.ts
│   │   │   ├── material.service.ts     ← closing-stock math, variance rules
│   │   │   ├── labour.service.ts       ← muster totals, efficiency metric
│   │   │   └── storage.service.ts      ← wraps StorageAdapter
│   │   ├── repositories/        DB access. Every method takes tenantId as first arg.
│   │   │   ├── tenant.repo.ts
│   │   │   ├── user.repo.ts
│   │   │   ├── site.repo.ts
│   │   │   ├── dpr.repo.ts
│   │   │   ├── material.repo.ts
│   │   │   └── labour.repo.ts
│   │   ├── middleware/          Fastify plugins — request-id, auth, tenant, error mapper
│   │   ├── storage/             StorageAdapter interface + local/s3 impls
│   │   ├── lib/                 Pure helpers — money.ts, dates.ts, uuid.ts, hash.ts, keys.ts
│   │   ├── config/              env.ts (Zod-validated), logger.ts
│   │   ├── plugins/             Fastify plugin registrations
│   │   ├── prisma.ts            Singleton PrismaClient
│   │   └── server.ts            Fastify bootstrap + graceful shutdown
│   ├── prisma/
│   │   ├── schema.prisma        Source of truth for DB schema
│   │   ├── migrations/          Prisma-generated, version controlled
│   │   └── seed.ts              Idempotent pilot seed (A N Building Solutions)
│   ├── tests/                   Vitest. Unit for services, integration for api/*.
│   ├── vitest.config.ts
│   ├── tsconfig.json
│   ├── package.json
│   └── Dockerfile
│
├── frontend/                    Vite + React PWA
│   ├── src/
│   │   ├── main.tsx             Router + providers
│   │   ├── App.tsx
│   │   ├── pages/               Route components (owner/, supervisor/, shared/, login)
│   │   ├── components/          Presentational primitives (Button, Card, Field, Table, Sheet…)
│   │   ├── features/            Feature-scoped: hooks, mutations, forms
│   │   │   ├── auth/
│   │   │   ├── dpr/
│   │   │   ├── materials/
│   │   │   ├── labour/
│   │   │   ├── sites/
│   │   │   └── users/
│   │   ├── services/            api.ts (fetch wrapper w/ auth + refresh)
│   │   ├── i18n/                en.json, hi.json, mr.json, index.ts
│   │   ├── lib/                 money.ts, dates.ts (mirror backend for display)
│   │   ├── styles/              tailwind entry + globals.css
│   │   └── env.ts               VITE_* env parsing (Zod)
│   ├── tests/                   Vitest + @testing-library/react
│   ├── public/                  Icons, manifest, offline fallback
│   ├── index.html
│   ├── vite.config.ts
│   ├── tailwind.config.ts
│   ├── tsconfig.json
│   ├── package.json
│   └── Dockerfile               Multi-stage: build → nginx:alpine
│
├── common/                      Shared TS types
│   ├── src/
│   │   ├── domain.ts            Site, User, DPR, MaterialItem, LabourEntry, etc.
│   │   ├── api.ts               Request/response DTO types
│   │   └── enums.ts             Role, DPRStatus, LabourCategory, MaterialUnit, etc.
│   ├── tsconfig.json
│   └── package.json
│
├── scripts/                     One-shot Node/bash scripts
│   ├── dev-db.sh                Create/drop the local dev DB using Homebrew pg
│   ├── gen-jwt-keys.sh          Generate RS256 keypair into backend/.env
│   └── reset-db.sh
│
├── .github/
│   └── workflows/
│       └── ci.yml               lint + typecheck + test
│
└── docs/                        Long-form docs
    ├── DATABASE.md              Data model + rationale
    ├── SECURITY.md              Auth model, RLS-later plan, secret handling
    ├── PILOT.md                 A N Building Solutions pilot mapping (workbook → app)
    └── ROADMAP.md               v1.1+ modules (indent/PO/GRN, cashflow, P&L, etc.)
```

**Naming conventions:**

- Files: `kebab-case.ts` for modules, `PascalCase.tsx` for React components.
- Directories: `kebab-case`.
- Test files: sibling `*.test.ts` next to the module they test.
- Exports: named exports, not default (except React route components).

---

## 5. Roles (current)

| Role         | Sees                          | Does                                                                    |
| ------------ | ----------------------------- | ----------------------------------------------------------------------- |
| `owner`      | All sites in their tenant     | Manage sites, users, material catalog. Read-all across labour/materials/machinery. |
| `supervisor` | Sites they're assigned to     | Log labour muster, record material movements + transfers, log machinery. |

Approval / countersign workflow is deferred (it lived with DPR — see
changelog §16). Additional roles (`accountant`, `finance_partner`, …) will
be added when the v1.1 modules that need them land.

---

## 6. Request lifecycle (backend)

```
HTTP → Fastify hook stack:
  1. request-id plugin       (attaches x-request-id)
  2. auth plugin             (verifies JWT, attaches req.user; noop for /auth/* and /healthz)
  3. tenant plugin           (resolves req.tenantId from JWT claim; hard-fails if missing on scoped routes)
  4. route handler           (validates body with Zod, calls service)
  5. service                 (pure business logic, calls repository)
  6. repository              (Prisma query, scoped by tenantId)
  7. response mapper         (domain object → API DTO)
  8. error mapper hook       (throws → JSON { error, code, requestId })
```

**No skipping layers.** Route handlers never touch Prisma directly. Services
never touch `req` or `reply`. Repositories never contain business rules.

---

## 7. Auth model

- User signs in with email + password → backend verifies against
  `users.password_hash` (argon2id, 3 iterations, 64 MB memory, parallelism 4).
- Backend issues **access token** (RS256 JWT, 15-min TTL, contains `sub`,
  `tenantId`, `role`, `iat`, `exp`) — returned in response body, held in
  frontend memory only.
- Backend issues **refresh token** (opaque random 64-byte token, 30-day TTL,
  stored hashed in `refresh_tokens` table) — sent as `httpOnly; Secure;
  SameSite=Lax` cookie.
- Frontend calls `POST /auth/refresh` when access token expires; that endpoint
  reads the cookie, rotates it (single-use), and issues a new access token +
  new refresh cookie.
- Logout: `POST /auth/logout` clears the DB row and the cookie.

---

## 8. Multi-tenancy

- Every tenant-scoped row has `tenant_id uuid not null`.
- The **repository helpers** reject any query that omits `tenantId`. Enforced
  at the ORM boundary.
- `req.tenantId` comes from the JWT claim, not the URL.
- **Cross-tenant queries are impossible** in v1 (no `admin` role that crosses
  tenants — reserved for a future superadmin surface).

---

## 9. Frontend architecture

- **Route → Page component** in `pages/`. Pages read search params, call
  feature hooks, and render feature components.
- **Feature hooks** in `features/<name>/` wrap TanStack Query for reads and
  mutations. Backend errors are surfaced via toast + inline form messages.
- **Presentational components** in `components/` are pure — no data fetching.
- **`services/api.ts`** is the single place that adds `Authorization: Bearer
  <token>`, handles 401 → refresh → retry once, and throws on non-2xx.
- **Global state:** just auth (Zustand) + i18n locale (Zustand). Everything
  else is TanStack Query cache or component state.
- **Mobile-first CSS:** every Tailwind class starts unprefixed (mobile).
  `sm:` / `md:` / `lg:` prefixes add desktop refinements. Never the other way
  around.
- **Layout:** bottom tab bar on `< md`, sidebar on `≥ md`.

---

## 10. Data model (v1)

Full detail in `docs/DATABASE.md`. Overview:

- `tenants` — one row per construction firm.
- `users` (tenant-scoped) — with `role` and `password_hash`.
- `refresh_tokens` — hashed, IP+UA bound.
- `sites` (tenant-scoped) — with `code` (BS-07), `name`, `budget_paise`,
  `imprest_limit_paise`.
- `site_assignments` — many-to-many user↔site with per-site role.
- `material_items` (tenant-scoped) — catalog of items (OPC 53, Fe500D 12 mm,
  …) with `unit` and `variance_norm_bps` (basis points, cement 200 = 2%).
- `dpr_reports` (tenant + site + date unique) — one per day per site with
  `status` (draft/submitted/approved/rejected), submitted/approved
  timestamps, weather remark.
- `dpr_work_progress` — activity, unit, planned, achieved, remark.
- `dpr_material_receipts` — item, qty, vendor, challan_no, photo_url.
- `dpr_machinery` — machine, own/hired, hours, idle, diesel_l.
- `dpr_issues` — free-text categorized notes.
- `labour_entries` — date, site, category, count, rate_paise, contractor
  (dept/contractor), source (linked to a DPR if applicable).
- `labour_contractor_bills` — bill_no, contractor, work_item, unit, qty,
  rate_paise, certified_by.
- `material_transactions` — site, item, date, kind (`opening` / `receipt` /
  `consumption` / `transfer_in` / `transfer_out`), qty, ref (challan/DPR),
  entered_by. Closing stock computed as a running sum, server-side.
- `material_verifications` — weekly physical count, book qty, physical qty,
  variance %, within-norm bool, countersigned_by.
- `audit_log` — every mutating action.

All decimal quantities stored as `Decimal(18,4)`. Money as `BigInt` paise.

---

## 11. Storage adapter

```ts
interface StorageAdapter {
  put(key: string, buf: Buffer, contentType: string): Promise<{ url: string }>;
  get(key: string): Promise<Buffer>;
  signedUrl(key: string, ttlSec: number): Promise<string>;
}
```

- `LocalStorageAdapter` writes to `backend/.storage/<tenantId>/<key>` and
  serves via `/uploads/:key` (auth-gated).
- `S3StorageAdapter` (later) uses a generic S3-compatible endpoint via the
  minimal `@aws-sdk/client-s3` — added only when we deploy.

Env `STORAGE_DRIVER=local|s3` selects at boot.

---

## 12. Testing strategy

| Layer                | Test type                                | Tool                    | Coverage target                        |
| -------------------- | ---------------------------------------- | ----------------------- | -------------------------------------- |
| Backend service      | Unit — pure functions, mocked repo       | Vitest                  | ≥ 80 % for material/labour math, auth  |
| Backend api          | Integration — real Fastify + real Postgres | Vitest                | Happy path per endpoint + one auth fail |
| Frontend components  | Snapshot + interaction                   | @testing-library/react  | Presentational only                    |
| Frontend features    | Behavior with mocked API (MSW)           | Vitest + MSW            | One golden path per feature            |
| E2E                  | Deferred to Playwright                   | —                       | —                                      |

**No mocking of Prisma.** Integration tests use a throwaway DB (create/drop
per suite).

---

## 13. Configuration

- All config via env vars. `.env.example` at repo root + each package.
- Backend validates env at boot with Zod — refuses to start if invalid.
- Frontend consumes `VITE_*` prefixed vars only (Vite convention).

Required backend env vars (v1):

| Var                      | Purpose                        | Example                                            |
| ------------------------ | ------------------------------ | -------------------------------------------------- |
| `DATABASE_URL`           | Prisma connection string       | `postgresql://user@localhost:5432/site_journal_dev` |
| `JWT_PRIVATE_KEY`        | RS256 private key (PEM)        | (multiline)                                        |
| `JWT_PUBLIC_KEY`         | RS256 public key (PEM)         | (multiline)                                        |
| `REFRESH_COOKIE_DOMAIN`  | Cookie scope                   | `localhost`                                        |
| `CORS_ORIGIN`            | Frontend origin                | `http://localhost:5173`                            |
| `STORAGE_DRIVER`         | `local` or `s3`                | `local`                                            |
| `STORAGE_LOCAL_ROOT`     | Local storage path             | `./.storage`                                       |
| `LOG_LEVEL`              | Pino level                     | `info`                                             |
| `NODE_ENV`               | Runtime mode                   | `development`                                      |
| `PORT`                   | Backend port                   | `4000`                                             |

---

## 14. Security posture

- **Passwords:** argon2id, never logged, never returned.
- **JWTs:** RS256, short-lived. Keys generated by `scripts/gen-jwt-keys.sh`.
- **Refresh tokens:** hashed in DB, single-use, IP + user-agent bound.
- **Cookies:** `Secure; HttpOnly; SameSite=Lax` (Secure disabled in dev over HTTP).
- **Input:** Zod at the API boundary, before any business logic runs.
- **Output:** DTO mappers strip sensitive fields (`password_hash`, tokens).
- **Errors:** prod error responses omit stack traces; `requestId` links to logs.
- **Rate limiting:** `@fastify/rate-limit` on `/auth/*` (10 / min per IP).
- **CORS:** allowlist from `CORS_ORIGIN` env — no `*`.

---

## 15. Roadmap markers

Debt / follow-ups get annotated inline in code as:

```ts
// TODO(v1.1): indent → PO → GRN 3-way match module
// TODO(scale): swap in Redis-backed rate limit when we exceed ~10 tenants
```

v1.1+ modules (in schema-friendly order):

1. Indent → PO → GRN → Invoice → Payment 3-way match (sheet 3).
2. Petty Cash Imprest (sheet 11).
3. RA Bills & Receivables (sheet 8).
4. Vendor Payment List (sheet 9).
5. Site P&L (sheet 7).
6. Cashflow Waterfall (sheet 5).
7. Supervisor Scorecard (sheet 6).
8. Bank Reconciliation (sheet 10).
9. Statutory Compliance calendar (sheet 12).
10. TA Claims (sheet 13).
11. Monthly Close Checklist (sheet 14).

---

## 16. Changelog

- **2026-09-15** — v1 initial architecture. Scope: DPR + Material Register +
  Labour Muster. Owner / Site Director / Supervisor roles. Multi-tenant from
  day 1. Mobile-first PWA. Local dev primary; deployment deferred.
- **2026-09-15** — v1.0.1: photo capture on DPR with geolocation. Stricter
  auth rate limits (10/min login, 30/min refresh). Audit log wired.
  Integration test suite. `docs/PARITY.md` + `docs/VALIDATION.md`. Fixed
  `safeJson` to serialize Prisma.Decimal via `toJSON`.
- **2026-09-15** — v1.1.0: `DataList` component (cards on `<md`, table on
  `md+`) — hard rule, no more `min-w-[…]` tables. Material register: hide
  Opening + Adjustment, show Received / Consumed / Transfer In / Transfer
  Out / Closing. New atomic site-to-site transfer endpoint
  (`POST /api/materials/transfers`) — paired `transfer_out` + `transfer_in`
  in one Prisma `$transaction`, overdraft guard, supervisor must be on both.
- **2026-09-15** — v1.2.0: **DPR module removed** (user, 2026-09-15 — "will
  think of it in future"). Prisma tables preserved. DPR pages/routes/
  services/tests deleted. Photo UI removed (upload endpoint + storage
  adapter kept for reuse). Approval workflow gone with DPR.
  **`site_director` role removed** — only `owner` and `supervisor`.
  New standalone **Machinery module** (`machinery_entries` table + service
  + page). Nav reordered: Dashboard → Labour → Materials → **Machinery** →
  Sites → Users. Dashboard rebuilt around today's labour cost + machinery
  hours.
