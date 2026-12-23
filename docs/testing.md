# Testing

| Layer | Tool | Where | What it proves |
|---|---|---|---|
| Unit | Vitest | `apps/api/test/unit.test.ts`, `apps/web/tests` | status policy, idempotency hashing, cursors, rate limiter, env validation, phone/upload helpers, i18n parity, quote store, form schema & payload |
| Integration | Vitest + **real PostgreSQL** | `apps/api/test/*.integration.test.ts` | migrations, constraints/triggers, RFQ atomicity & rollback, idempotency, reference generation, optimistic concurrency, upload lifecycle, auth rotation/reuse, RBAC matrix, public catalogue/search |
| Concurrency | same | `rfq.integration`, `admin.integration` | 15 parallel duplicate RFQs → 1 record; 25 parallel RFQs → unique gap-free references; 8 parallel edits → 1 winner; racing upload claims → 1 winner |
| Browser (admin) | Playwright (`apps/admin/e2e`) | desktop | login/lockout messaging, session restore from the HttpOnly cookie (no JWT in script-readable storage), RFQ review → workflow → **stale-version refusal after a colleague changes the same request**, publish-needs-verification |
| Browser | Playwright (`apps/web/e2e`) | desktop + mobile (Pixel 7) | quote journey with real upload, retry-with-same-key, zero-result → "Send us your item code", Arabic gate, no prices/checkout wording, axe WCAG A/AA on key pages |

## Running

```bash
# integration tests need a database the test user can create tables in
TEST_DATABASE_URL=postgres://user:pass@localhost:5432/albayan_test pnpm --filter @albayan/api test

# browser tests need the whole stack
pnpm db:migrate && pnpm db:seed -- --demo
pnpm --filter @albayan/api dev   &          # :4000
pnpm --filter @albayan/web build && pnpm --filter @albayan/web start   # :3000 (or set E2E_BASE_URL)
pnpm --filter @albayan/web exec playwright install chromium
E2E_BASE_URL=http://localhost:3000 pnpm test:e2e

# admin browser tests (create the admin first with bootstrap-admin)
E2E_ADMIN_EMAIL=… E2E_ADMIN_PASSWORD=… E2E_ADMIN_URL=http://localhost:3001 pnpm --filter @albayan/admin test:e2e
```

`RATE_LIMIT_DISABLED=true` exists **for `NODE_ENV=test` only**; env validation rejects it anywhere else.

## Not yet automated (manual before launch)

Arabic/RTL visual review once content exists · real R2 presigned PUT/CORS · real Brevo delivery · Lighthouse budget runs on
production data · screen-reader pass (NVDA/VoiceOver) of the quote wizard.
