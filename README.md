# Albayan Diamond Trading Est. — website & CMS

A **B2B catalogue + Request-for-Quotation (RFQ) platform** for laboratory products and furniture projects. It is *not* an
e-commerce store: there is no checkout, payment or public pricing. The journey is

`Discover → Search/Browse → Select products or describe a project → Quantities/specs/files → Submit RFQ → Sales review → Quotation`

## Repository map

| Path | What it is |
|---|---|
| `apps/web` | Public site — Next.js (App Router), ISR/RSC, SEO, English + Arabic (RTL) |
| `apps/admin` | Custom CMS & RFQ operations — Next.js, client-rendered, noindex |
| `apps/api` | NestJS + Fastify REST API, OpenAPI, auth/RBAC, RFQ domain |
| `packages/database` | Drizzle schema, SQL migrations, seed, search helpers |
| `packages/contracts` | Generated `openapi.json` (the network contract) |
| `packages/api-client` | **Generated** Orval clients: fetch functions, TanStack Query hooks, Zod schemas |
| `packages/ui` | Design-system primitives (Button, FormField, Dialog, Pagination…) |
| `packages/i18n` | Locales, message dictionaries, localisation + formatting helpers |
| `packages/validation` | Phone/E.164, upload allow-lists, magic-byte checks, units |
| `packages/config-*` | Shared TypeScript, ESLint, Tailwind (design tokens) config |
| `docs/` | Architecture & decisions, deployment, launch checklist |

Contract flow (never hand-copy types): **NestJS (Zod DTOs) → OpenAPI → Orval → `packages/api-client` → web/admin**.

State ownership: **TanStack Query** = server state · **Zustand** = client state (quote basket, admin session) ·
**React Hook Form + Zod** = forms · **URL search params** = shareable filters · **PostgreSQL** = the only authoritative business state.

## Quick start (local)

Requirements: Node 22+, pnpm 10, PostgreSQL 15+ (or `docker compose up -d db`).

```bash
pnpm install
cp .env.example .env                       # then fill DATABASE_URL and the JWT keys below
pnpm --filter @albayan/api keys:generate   # prints JWT_* lines (EdDSA, with kid) — paste into .env
pnpm db:migrate                            # applies packages/database/migrations
pnpm db:seed                               # roles/permissions + brief-derived brands, categories, copy (add `-- --demo` for dev demo data)
BOOTSTRAP_ADMIN_EMAIL=you@example.com BOOTSTRAP_ADMIN_PASSWORD='a-long-passphrase' pnpm --filter @albayan/api bootstrap-admin
pnpm dev                                   # api :4000 · web :3000 · admin :3001
```

There is **no default admin password**; the first super admin is created once from environment variables.

## Commands

| Command | Purpose |
|---|---|
| `pnpm dev` / `build` / `lint` / `typecheck` / `test` | Orchestrated by Turborepo |
| `pnpm test:e2e` | Playwright journeys (needs the stack running; see `docs/testing.md`) |
| `pnpm db:generate` | Create a migration from schema changes (commit the SQL) |
| `pnpm db:migrate` / `db:seed` / `db:studio` | Apply / seed / inspect |
| `pnpm api:generate` | Rebuild `openapi.json` from the running code **and** regenerate the Orval clients |

CI fails when migrations, `openapi.json` or the generated client are out of date.

## Correctness guarantees (and the tests that prove them)

* **RFQ creation is atomic** — RFQ, items, attachment links, reference, status history and the notification outbox row
  commit together or not at all. Email is sent *after* commit by an outbox worker; a mail failure never loses an RFQ.
* **Idempotent** — `Idempotency-Key` + a unique `(scope, key)` row *inside the same transaction*: 15 simultaneous
  duplicate submissions create exactly one RFQ; a reused key with a different body is rejected.
* **Concurrency-safe references** — `AB-RFQ-YYYY-NNNNNN` from a locked counter row (never `MAX()+1`); 25 concurrent
  submissions yield 25 unique, gap-free numbers; a rolled-back submission burns no number.
* **Optimistic concurrency** — every admin edit sends the `version` it loaded; stale writes get `409` with the current
  version (8 simultaneous edits ⇒ exactly one wins). PATCH never resets omitted fields to defaults.
* **Uploads** — presigned direct-to-R2; server verifies size, declared type and magic bytes; ownership via a hashed
  one-time secret; a file can belong to exactly one RFQ; private files only via short-lived signed URLs (audited).
* **Auth** — EdDSA JWT with `kid` (rotation-ready), 10-min access token in memory only, rotating HttpOnly refresh cookie,
  reuse detection revokes the whole family, CSRF token + Origin allow-list, account lockout, Argon2id, DB-evaluated RBAC
  (a disabled user loses access immediately).
* **Data integrity in the database** — FKs, `CHECK`s, partial unique indexes, category-cycle trigger, immutable RFQ
  reference, append-only history/audit, "published ⇒ verified" constraints.

Run `pnpm test` (requires PostgreSQL; the API suite uses a real database and parallel requests).

## Business-content rules baked in

* Customer copy is taken verbatim from the brief; designer/editorial notes are kept in internal fields and never serialised.
* Proposed / unverified items (ABDOS range, group 10/14/15 brands, privacy text, Arabic) are seeded as **DRAFT**.
* A product, variant, brand claim or project can only be **published when marked Verified** — enforced by API *and* DB.
* No prices, stock, warranty, authorisation, delivery-time or certification claims exist anywhere in the system.
* **Arabic is architecture-complete but switched off** until the business approves it (`/ar` returns 404, no language
  switch). See `docs/launch-checklist.md` → *Enabling Arabic*.

See [`docs/architecture.md`](docs/architecture.md), [`docs/deployment.md`](docs/deployment.md) and
[`docs/launch-checklist.md`](docs/launch-checklist.md).
