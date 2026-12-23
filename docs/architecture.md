# Architecture & decision records

```
 Visitor ─▶ apps/web (Next.js: RSC + ISR, client islands for quote flow)
 Admin   ─▶ apps/admin (Next.js, CSR, noindex)
                   │  generated Orval client (fetch / TanStack Query / Zod)
                   ▼
            apps/api  (NestJS + Fastify · REST · OpenAPI)
              Controller ─▶ Service (owns the transaction) ─▶ Drizzle ─▶ PostgreSQL
                   │                                           └─ outbox_events ─▶ worker ─▶ Email / web revalidation
                   └─ StorageDriver ─▶ Cloudflare R2 (S3 API) — presigned PUT / signed GET
```

## Request lifecycles

**Submit an RFQ** (`POST /api/v1/rfqs`, anonymous, rate-limited)
1. Zod validates the body (cross-field rules per RFQ type); `Idempotency-Key` required.
2. One DB transaction: insert idempotency row (unique) → resolve catalogue ids against *published* rows and snapshot
   name/code/brand/variant → lock & claim upload intents → take the reference counter lock → insert RFQ, items,
   project/service detail, attachments, status history, outbox event → mark idempotency completed.
3. Commit. The response (`201` + reference) is produced only now.
4. After commit the outbox worker emails sales (retry with backoff; `FOR UPDATE SKIP LOCKED`).

**Publish content** — admin mutation, audit row and `web.revalidate` outbox event commit together; the worker then calls
`POST /api/revalidate` on the web app so the ISR cache for the affected tags refreshes immediately.

## Decision records

* **ADR-001 Drizzle over Prisma.** Transparent SQL for locking, `ON CONFLICT`, partial indexes, triggers and keyset
  queries — the correctness-critical parts of this system.
* **ADR-002 OpenAPI → Orval.** One contract, three generated artefacts (fetch functions for Server Components,
  TanStack hooks, Zod schemas). CI blocks drift.
* **ADR-003 Explicit validation binding.** The toolchain is esbuild-based (tsx/vitest/tsup) and emits no
  `design:paramtypes`, so Nest's implicit parameter-type validation cannot work. Every body/query uses `@ZBody(Dto)` /
  `@ZQuery(Dto)` and docs are declared explicitly (`@ApiZodBody`, `@ApiZodQuery`, path params derived from the route).
  Injection uses explicit `@Inject(Token)`. Result: no dependency on compiler metadata, faster tests.
* **ADR-004 Idempotency inside the business transaction.** Concurrent duplicates block on the unique index and then
  replay the committed response; a rollback releases the key. No "in-progress" limbo states.
* **ADR-005 Gap-free reference counter** (row-locked upsert, taken last in the transaction) instead of a sequence:
  staff expect consecutive numbers, and the lock window is a few milliseconds.
* **ADR-006 Postgres search** — normalised `search_text` maintained by triggers + `pg_trgm` GIN; exact/near-exact code
  matches rank first; Arabic normalised identically in SQL and TypeScript (tested for parity). Replace behind the same
  API if volume ever justifies a search engine.
* **ADR-007 Private R2 for RFQ files.** Object keys are server-generated; the DB stores keys, never URLs; staff open
  files through 5-minute signed URLs and every open is audit-logged.
* **ADR-008 In-memory rate limiting** per instance (login 10/15 min, RFQ 8/10 min, uploads, contact, search). Swap
  `RateLimitGuard.consume` onto a shared store if the API is scaled horizontally.
* **ADR-009 CSP.** Next.js bootstrap scripts are inline, and a nonce would force dynamic rendering (defeating ISR).
  `script-src 'unsafe-inline'` is therefore allowed on the public site; everything else (frames, forms, objects, base,
  connect/img origins) is locked down. The admin and API are stricter.
* **ADR-010 Arabic gating.** Two independent switches must both be on: the `locales` setting (with
  `arabicApproved: true`, only settable by `settings.manage`) and `NEXT_PUBLIC_ARABIC_ENABLED`. Until then `/ar/*` is a
  404, no hreflang for `ar` is emitted and no language switch renders.

## Data model highlights

`products` (one canonical row; many `categories` through `product_categories`, one primary) → `product_variants`
(own verified item code, pack, sterility…) · `product_media` · `product_documents`. `rfq_items` keep **snapshots** so an
RFQ stays understandable after the catalogue changes; live FKs are `RESTRICT` (archive, never delete, a referenced
product). `rfqs.reference_number` is unique, format-checked and immutable (trigger). `rfq_status_history` and
`audit_logs` are append-only (trigger). Timestamps are UTC `timestamptz`; display uses `Asia/Riyadh`.

## Security checklist (implemented)

Default-deny global guard · permissions read from the DB per request · Argon2id · lockout · EdDSA + `kid` ·
refresh rotation + reuse detection · CSRF token & Origin allow-list for cookie endpoints · strict CORS allow-list ·
Helmet · request-id correlation · structured error codes (no stack traces) · PII-free access logs · upload type/size/
magic-byte validation · signed URLs only · audit log scrubbing of credential-like keys · env validation at boot
(production refuses insecure cookie/storage/CORS settings).
