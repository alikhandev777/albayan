# Deployment

| Component | Target | Notes |
|---|---|---|
| `apps/web` | Vercel (root `apps/web`, install at repo root) | ISR; set `NEXT_PUBLIC_*`, `API_INTERNAL_URL`, `REVALIDATE_SECRET` |
| `apps/admin` | Vercel (separate project, root `apps/admin`) | `NEXT_PUBLIC_ADMIN_API_URL` |
| `apps/api` | Container host (Render / Railway / Fly / VPS) | `docker build -f apps/api/Dockerfile .` from the repo root |
| PostgreSQL | Neon | **Pooled** URL → `DATABASE_URL`; **direct** URL → `DATABASE_URL_DIRECT` (migrations) |
| Files | Cloudflare R2 | Private bucket for RFQ files, public bucket/CDN for catalogue media |
| Email | Brevo (or any transactional SMTP) | verified sender domain; `EMAIL_FROM` is fixed server-side |

## Environments

Keep **staging separate from production**: its own database, R2 buckets and secrets. Staging sets
`NEXT_PUBLIC_ROBOTS_INDEX=false` (robots disallow-all + `noindex`). Vercel preview deployments must point at the staging
API/DB — never production.

## Cookies and domains

Put web, admin and API under one registrable domain (e.g. `www.`, `admin.`, `api.` of the company domain) and set
`COOKIE_DOMAIN` + `COOKIE_SECURE=true`. `SameSite=Lax` (default) is then sufficient; cross-site hosting needs
`COOKIE_SAMESITE=none` (the API requires `COOKIE_SECURE=true` for it). Cookie endpoints are additionally protected by an
`X-CSRF-Token` header check and an `Origin` allow-list.

## Release procedure

1. CI green (lint, typecheck, migration/contract freshness, tests, build, e2e).
2. **Back up** (Neon point-in-time restore is automatic; take a manual branch before risky migrations).
3. Apply migrations as a separate step with the direct URL: `DATABASE_URL_DIRECT=… pnpm db:migrate`.
   Migrations must be backward-compatible with the *currently running* API (expand → deploy → contract).
4. Deploy the API; wait for `GET /health/ready`.
5. Deploy web/admin.
6. First install only: `pnpm db:seed` (idempotent, never overwrites edits) then `bootstrap-admin`.
   **Never** run `db:seed --demo` in production (it refuses when `NODE_ENV=production`).

## Signing-key rotation

`pnpm --filter @albayan/api keys:generate auth-2027-01` → add the new public key to `JWT_PUBLIC_KEYS_JSON` (keep the old
one), switch `JWT_ACTIVE_KID`/`JWT_PRIVATE_KEY`, deploy; remove the old public key after `ACCESS_TOKEN_TTL_SECONDS`.

## R2 configuration

* Private bucket: no public access. CORS: allow `PUT` from the web origin with headers `Content-Type`.
* Public bucket: custom domain/CDN → `R2_PUBLIC_BASE_URL`; objects are immutable (`/media/YYYY/MM/<uuid>.<ext>`).
* Lifecycle rule: delete objects under `rfq/` that have no database row after 7 days (abandoned uploads are also
  expired in the DB by `UploadsService.cleanupExpired`).

## Operations

* Health: `GET /health/live`, `GET /health/ready` (no internals exposed). Logs are JSON, one access line per request
  with `requestId` (also returned as `x-request-id` and in error bodies) — quote it when debugging a failed RFQ.
* Scheduled cleanup: `IdempotencyService.purgeExpired()` and `UploadsService.cleanupExpired()` (hook to a daily cron).
* Failed notifications: `outbox_events` rows with `status='FAILED'` after 8 attempts — alert on that.
