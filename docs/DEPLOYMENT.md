# Deployment — Vercel + Supabase

> ⚠️ **Vercel auto-deploy tip**: after pushing to `main`, always confirm the
> **Deployments** tab is building the actual latest commit. If Vercel is
> rebuilding an old commit (from a "Redeploy" click), the fix from a newer
> commit won't be applied. Trigger a fresh deploy or push another commit.


The playbook to get Site Journal live for the first time. Once the pilot is
past this stage, we should revisit the "known limits" section at the bottom.

## Prereqs

- A [Vercel](https://vercel.com) account with `gh` integration.
- A [Supabase](https://supabase.com) account. Free tier is enough for the pilot.
- The `vercel` and `supabase` CLIs are optional — the dashboard is fine.

---

## 1. Provision the database (Supabase)

1. **Create project**: pick a region close to your users (e.g. `ap-south-1`
   Mumbai). Save the project password somewhere safe.
2. **Get connection strings**: Project Settings → Database → Connection string.
   Copy both:
   - **Session mode (port 5432)** → this is `DIRECT_URL`. Used by
     `prisma migrate` — one long-lived connection per session.
   - **Transaction mode (port 6543)** with `?pgbouncer=true&connection_limit=1`
     → this is `DATABASE_URL`. Used by the running app. The
     `connection_limit=1` is critical for serverless — every warm Vercel
     instance opens its own connection.

## 2. Apply migrations

From your laptop, once — before the first deploy:

```bash
export DATABASE_URL="postgres://postgres.[ref]:[pw]@aws-0-[region].pooler.supabase.com:5432/postgres"
export DIRECT_URL="$DATABASE_URL"
pnpm --filter backend db:migrate deploy
pnpm --filter backend db:seed
```

Re-run `db:migrate deploy` any time you add a new migration in the future.

## 3. Push the code to GitHub

If you haven't already:

```bash
git init
git add .
git commit -m "site-journal initial"
gh repo create rushikeshdikey/site-journal --private --source=. --push
```

## 4. Import to Vercel

1. Vercel dashboard → Add New → Project → import the GitHub repo.
2. Framework preset: **Other** (our `vercel.json` overrides everything).
3. Add these environment variables (see `.env.production.example` for the
   full list — paste from your generated keys):
   - `DATABASE_URL` — Supabase pooler URL
   - `DIRECT_URL` — Supabase direct URL
   - `JWT_PRIVATE_KEY` — from `bash scripts/gen-jwt-keys.sh`
   - `JWT_PUBLIC_KEY` — same
   - `REFRESH_COOKIE_DOMAIN` — your Vercel domain, e.g. `site-journal.vercel.app`
   - `REFRESH_COOKIE_SECURE=true`
   - `CORS_ORIGIN` — `https://<your-vercel-domain>`
   - `PUBLIC_BASE_URL` — same
   - `STORAGE_DRIVER=local`
   - `STORAGE_LOCAL_ROOT=/tmp/.storage`
   - `NODE_ENV=production`
   - `LOG_LEVEL=info`
4. Click **Deploy**.

## 5. Verify

Once green:

- `https://<your-vercel-domain>/api/healthz` → `{ ok: true }`
- `https://<your-vercel-domain>/api/readyz` → `{ ok: true }` (proves DB is reachable)
- Open the site → login as `owner@anbuild.test` / `owner123` (from seed).

## 6. Custom domain (optional)

- Vercel → Project → Domains → add your domain.
- Update `REFRESH_COOKIE_DOMAIN`, `CORS_ORIGIN`, `PUBLIC_BASE_URL` to match.
- Redeploy for env changes to take effect.

---

## Known limits (accept for pilot, revisit after)

| Concern              | State                                                                                   |
| -------------------- | --------------------------------------------------------------------------------------- |
| Rate limiting        | `@fastify/rate-limit` is in-memory per warm serverless instance. Not shared across cold starts. For real prod → wire up an in-memory Redis (Upstash) and swap the store. |
| Photos + storage     | UI removed with DPR. Upload endpoint still points at `/tmp` on Vercel — ephemeral. Replace `STORAGE_DRIVER` with `s3` and drop in an `S3StorageAdapter` before re-enabling photo capture. |
| Cold starts          | First request after ~5 min idle pays ~1–2 s Prisma boot. Acceptable for internal contractor use. |
| pgbouncer + prepared statements | Prisma sets `pgbouncer=true` on the connection string, which turns off prepared statements. This matters if you add raw SQL that uses named params — use `$queryRaw` with template literals. |
| CI                   | No GitHub Actions workflow yet. Vercel auto-runs the build on push; local `pnpm test` before merge is the gate. |
| Migrations           | Currently run from a laptop against `DIRECT_URL`. Consider adding a Vercel post-deploy hook or a manual runbook when you have >1 person deploying. |

## Rollback

- Vercel → Deployments → click any prior deployment → "Promote to production".
- Roll back a bad migration: `pnpm --filter backend prisma migrate resolve --rolled-back <migration_name>` then apply a fix migration.

## Troubleshooting

- **500 from `/api/*`** → check Vercel function logs. Common: missing env var,
  wrong `DATABASE_URL` (pooler URL missing `?pgbouncer=true`), or JWT keys with
  broken newlines.
- **`P1001` Prisma error** → the `DATABASE_URL` can't reach Supabase. Confirm
  the connection string is transaction-pooler on port 6543.
- **`P1010` Prisma error on migrate** → `DIRECT_URL` missing. Migrations need
  a direct (non-pooled) connection.
- **Refresh cookie not being set** → `REFRESH_COOKIE_DOMAIN` doesn't match the
  domain you're hitting; `REFRESH_COOKIE_SECURE` must be `true` in prod.
