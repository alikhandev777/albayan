# Launch checklist

The brief lists items that **must be confirmed by the company** before they can be published. The system is built so none
of them can leak out early: each is either seeded as `DRAFT`, held in an internal-only field, or empty.

## Company approvals (owner: Albayan)

- [ ] Official **English and Arabic company names** (Arabic is currently *not* shown — the English name is used everywhere)
- [ ] Approved **logo files** (a text wordmark is used until supplied) and brand logos at correct aspect ratios
- [ ] **Domains**: the brief shows `www.albayan-diamond.com` (website) but `@albayan-trading.com` (email) — confirm which is canonical, set `NEXT_PUBLIC_SITE_URL`, DNS, and a verified sender domain
- [ ] **Sales inbox** (`SALES_EMAIL`), WhatsApp number, **map link**, **service area**, **business hours** → Admin → Settings → `contact`
- [ ] **Privacy notice text** (publish content block `privacy.notice`; bump `privacy.noticeVersion`). The form currently shows a plain consent sentence only — no legal wording is invented in code
- [ ] Rate-limit and upload size limits are acceptable (defaults: 10 MB images, 20 MB PDF/Excel, 60 MB per RFQ)

## Catalogue (owner: Sales)

- [ ] Brand permissions; wording for Borosil authorisation limited to the current letter's scope/validity (Brand → *Approved claim*, then mark **Verified**)
- [ ] Group **15** trading name checked against the logo (seeded as draft); groups **10** and **14** (mixed brands) confirmed; WaterVac supplier confirmed
- [ ] **ABDOS** item list, approved images, data sheets; confirm what is offered *before* publishing the ABDOS brand/categories (seeded draft). Do **not** imply local stock or authorised-distributor status
- [ ] Verified item codes, pack sizes, sterility, ratings and compatibility per variant (a variant cannot be published until *Verified*)
- [ ] Approved product images with localised alt text; data sheets marked *Verified*

## Furniture & projects

- [ ] Furniture categories, finishes and installation coverage approved; what is made in-house vs sourced identified
- [ ] Project photos **with permission** (`publicationPermission = Verified`); concept designs flagged as *Concept*
- [ ] Warranty terms published only if approved (there is deliberately no warranty field)

## Enabling Arabic (do last)

1. Complete Arabic fields in Admin (products, categories, brands, furniture pages, projects, content blocks, alt text) — gaps fall back to English with a correct `lang` attribute.
2. Have a native speaker review `packages/i18n/src/messages/ar.ts` (currently a **draft**).
3. Settings → `locales`: `{ "enabled": ["en","ar"], "default": "en", "arabicApproved": true }`.
4. Set `NEXT_PUBLIC_ARABIC_ENABLED=true` on the web deployment and redeploy.
5. Re-run `pnpm test:e2e` and review RTL pages manually (header, filters, forms, tables, breadcrumbs, pagination, success page).

## Technical sign-off

- [ ] Production env validated (the API refuses to boot otherwise); backups enabled; R2 CORS/lifecycle set
- [ ] HTTPS, restricted CORS, `NEXT_PUBLIC_ROBOTS_INDEX=true` **only** on production; `/sitemap.xml` and `robots.txt` correct; admin `noindex`
- [ ] Health checks wired to monitoring; alert on `outbox_events.status='FAILED'`; error tracking with PII scrubbing if Sentry is added
- [ ] **End-to-end test required by the brief**: a mixed quote (catalogue products + a spreadsheet + a room photo) submitted on **mobile and desktop**; confirm server validation, persistence, attachment access in admin, the sales email, reference number, error recovery/retry, working **call** and **WhatsApp** links (`pnpm test:e2e` covers the automatable parts)
- [ ] Searches "15 ml tube", "pH meter", "school desk" return sensible results once real products are loaded
- [ ] Unique title + description on every page; descriptive image alt text everywhere
