# Validation — every write is Zod-checked

Single-page reference. Every mutating endpoint runs its body through one of
these Zod schemas *before* touching business logic. Failure → HTTP 422 with
`{ error, code: 'validation', requestId, details }`.

## Auth

- `POST /api/auth/login`
  - `email` — RFC email, required
  - `password` — non-empty string
- Rate limit: **10 requests / minute / IP**.

## Users (owner-only)

- `POST /api/users/`
  - `email` — RFC email
  - `name` — 1–120 chars
  - `role` — one of `owner | site_director | supervisor | accountant | finance_partner | commercial_partner | contracts_partner`
  - `password` — 8–200 chars
  - `siteIds?` — array of UUIDs

## Sites (owner-only for writes)

- `POST /api/sites/`
  - `code` — 1–32 chars
  - `name` — 1–200 chars
  - `address?`, `budgetPaise?`, `imprestLimitPaise?` — nullable strings/numeric
- `POST /api/sites/:id/assign`
  - `userId` — UUID

## DPR

- `POST /api/dpr/` (upsert, supervisor)
  - `siteId` — UUID (must belong to tenant + supervisor must be assigned to it)
  - `date` — `YYYY-MM-DD`
  - `weather?`, `workHoursLost?`, `siteIssues?`, `visitors?`, `safetyIncidents?`, `materialShortageNext3d?` — nullable strings
  - `progress[]` — `{ activity(min 1), location?, unit?, plannedQty, achievedQty, remark? }`
  - `machinery[]` — `{ machine(min 1), ownership: own|hired, hoursWorked, idleHours, dieselLtr, remark? }`
- `POST /api/dpr/:id/submit` — supervisor only, must be draft or rejected
- `POST /api/dpr/:id/approve`
  - `status` — `approved | rejected`
  - `rejectionReason?` — required if status=rejected in practice
  - Role: owner or site_director only
- `POST /api/dpr/:id/photos`
  - `storageKey` — must start with `<tenantId>/…` (cross-tenant rejected)
  - `url`, `contentType` — required
  - `caption?`, `lat?`, `lng?`, `capturedAt?` — optional
  - Supervisor can only attach while status ∈ {draft, rejected}

## Materials

- `POST /api/materials/items` (owner)
  - `name` (1–120), `unit` (1–16), `varianceNormBps?` (int ≥ 0)
- `POST /api/materials/transactions`
  - `siteId`, `itemId` — UUID
  - `dprId?` — optional link
  - `date` — YYYY-MM-DD
  - `kind` — `opening | receipt | consumption | transfer_in | transfer_out | adjustment`
  - `qty` — decimal string, must be > 0 (service rule)
  - `vendor?`, `challanNo?`, `activity?`, `transferPeerSiteId?`, `remark?`
- `POST /api/materials/verifications`
  - `siteId`, `itemId`, `date`, `bookQty`, `physicalQty` (required)
  - `explanation?`, `countersigned?`
  - Variance / withinNorm computed server-side.

## Labour

- `POST /api/labour/entries`
  - `siteId` — UUID
  - `dprId?` — optional link
  - `date` — YYYY-MM-DD
  - `category` — one of `mason | helper | carpenter | bar_bender | machine_operator | other`
  - `source` — `departmental | contractor`
  - `count` — int > 0
  - `ratePaise` — decimal string ≥ 0
  - `contractorName?`, `remark?`
  - `amountPaise` = `count × ratePaise`, server-computed.
- `POST /api/labour/contractor-bills`
  - `siteId`, `billNo`, `weekStart`, `contractor`, `workItem`, `unit`, `qty`, `ratePaise`
  - `measuredBy?`, `certifiedBy?`
  - `amountPaise` = `qty × ratePaise` (rounded), server-computed.

## Uploads

- `POST /api/uploads/`
  - `filename` (1–200), `contentType`, `base64`
  - Cap: **8 MB** (per file)
  - Allowed content types: `image/jpeg`, `image/png`, `image/webp`, `application/pdf`
- `GET /api/uploads/:key`
  - Auth required. Cross-tenant key access rejected (403).

## Query params (list endpoints)

- Every list endpoint that accepts filters validates them via Zod too
  (`siteId?`, `status?`, `from?`, `to?` — all with the same date regex).

## Frontend

- HTML `required` / `type="email"` / `type="number"` / `inputMode="decimal"` for
  soft client-side validation.
- Toast on backend error, form remains editable.
- All monetary and numeric values are strings on the wire so nothing is lost
  in JSON serialization of BigInt / Decimal.
