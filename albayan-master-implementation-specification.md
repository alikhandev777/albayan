# ALBAYAN DIAMOND TRADING EST.
# Master Website Implementation Specification

> **Purpose of this file**
>
> This document is the engineering and implementation specification for building the Albayan Diamond Trading Est. website and its supporting admin/backend systems.
>
> The original business/design brief provided separately by the client is the **business-content source of truth**. This implementation specification defines **how the system must be engineered**.
>
> Claude/AI implementation agents must read **both documents completely before changing or generating code**.
>
> If there is any conflict:
>
> 1. The original Albayan business/design brief controls **business facts, wording, product categories, brands, customer journeys, contact information, colors, content, and requested functionality**.
> 2. This implementation specification controls **technical architecture, engineering standards, security, contracts, state management, data integrity, testing, and implementation rules**.
> 3. Never silently invent business facts that are absent from the original brief.
> 4. Never weaken the engineering/security/data-integrity rules in this file merely to make implementation faster.

---

# 1. PROJECT CONTEXT

Albayan Diamond Trading Est. is a Jeddah, Saudi Arabia business that operates primarily through a **commercial catalogue + RFQ / Request for Quotation model**.

This is **not a conventional B2C e-commerce store**.

The website must support multiple commercial journeys:

- Laboratory product discovery and quotation.
- Laboratory equipment and consumables.
- Brand/manufacturer-based product discovery.
- Laboratory furniture projects.
- School and university furniture projects.
- Office/home/kitchen/custom furniture enquiries where approved by the source brief.
- Project/gallery presentation.
- Equipment service enquiries.
- File-based RFQ submission.
- Sales-team follow-up.
- English and Arabic presentation.

The site must help a visitor discover what Albayan offers, give Albayan enough structured information to understand the requirement, and convert the visitor into a qualified quotation request.

The primary commercial flow is:

```text
Discover
   ↓
Search / Browse / Compare
   ↓
Select products OR define project requirement
   ↓
Provide quantities / specifications / dimensions / files
   ↓
Submit RFQ
   ↓
Albayan sales team reviews request
   ↓
Quotation is prepared externally/internally
   ↓
Customer is contacted
```

There is currently **no requirement to implement online checkout, card payment, customer wallet, shopping payment flow, or price-based e-commerce checkout**.

---

# 2. PRODUCT PRINCIPLES

The system must be designed around the following principles.

## 2.1 RFQ-first, not checkout-first

The main commercial CTA is:

```text
Request a Quote
```

Do not redesign the site around:

```text
Buy Now
Checkout
Pay Now
Add Payment Method
```

unless the client explicitly changes the business model later.

## 2.2 Product catalogue must feel commercial

Even though this is not a normal e-commerce checkout site, the catalogue should still have strong commercial UX:

- Search.
- Categories.
- Brands.
- Product cards.
- Product detail pages.
- Variants.
- Specifications.
- Manufacturer data/document links.
- Quantity.
- Quote list.
- Related products where valid.
- Clear RFQ CTA.
- Attachment support.

## 2.3 Project enquiries are different from product enquiries

Do not force furniture/project customers through product-cart UX.

Furniture/project flows should capture:

- Room/project type.
- Dimensions.
- Quantities / seat counts where applicable.
- Material/finish requirements.
- Installation requirements.
- Site city/location.
- Drawings.
- Floor plans.
- Photos.
- Notes.
- Preferred delivery timing if applicable.

## 2.4 Content must be editable

The public site must not require source-code changes for routine content management.

Admins must be able to manage the catalogue and major website content using the custom admin system.

## 2.5 Arabic is a first-class requirement

Arabic is not a cosmetic translation layer added at the end.

The system architecture must support:

- `en`
- `ar`
- RTL rendering.
- Localized content fields.
- Localized slugs where appropriate.
- Correct number/model-code handling inside RTL.
- Direction-aware layouts.
- Proper Arabic font selection.

---

# 3. NON-GOALS

Unless explicitly requested later, do **not** implement:

- Online payment gateway.
- Customer checkout.
- Shopping cart requiring payment.
- Customer wallet.
- Loyalty points.
- Marketplace/multi-vendor logic.
- Full ERP.
- Inventory accounting.
- Warehouse system.
- Supplier procurement system.
- Native iOS app.
- Native Android app.
- React Native app.
- Flutter app.
- Separate third-party CMS such as WordPress, Strapi, Sanity, Contentful, or Directus.
- Overly complex event-driven microservices.
- Kafka.
- Kubernetes.
- Elasticsearch on day one.
- GraphQL.
- WebSockets unless a real-time requirement is later introduced.

Keep the architecture strong but proportionate to the actual product.

---

# 4. REQUIRED HIGH-LEVEL ARCHITECTURE

Use a **pnpm + Turborepo monorepo**.

Recommended structure:

```text
/
├── apps/
│   ├── web/                  # Public Next.js website
│   ├── admin/                # Private Next.js admin/CMS
│   └── api/                  # NestJS + Fastify REST API
│
├── packages/
│   ├── ui/                   # Shared UI primitives
│   ├── api-client/           # Orval-generated client/hooks
│   ├── contracts/            # Shared/generated contract artifacts
│   ├── validation/           # Shared reusable validation helpers
│   ├── database/             # Drizzle schema, migrations, DB helpers
│   ├── config-eslint/
│   ├── config-typescript/
│   ├── config-tailwind/
│   ├── i18n/
│   └── utils/
│
├── tooling/
├── docs/
├── turbo.json
├── pnpm-workspace.yaml
└── package.json
```

Use workspace boundaries carefully.

Apps must not import random implementation internals from one another.

Reusable code belongs in packages only when genuinely reusable.

---

# 5. TECHNOLOGY STACK

## 5.1 Runtime / package tooling

Use:

- Current supported LTS Node.js.
- pnpm.
- Turborepo.
- TypeScript strict mode.

Do not use npm/yarn inconsistently inside the monorepo.

## 5.2 Public web application

Use:

- Next.js.
- App Router.
- TypeScript.
- React.
- Tailwind CSS.
- shadcn/ui or shared primitives derived from it.
- Server Components where they improve the public website.
- SSR / ISR / static rendering strategically.
- TanStack Query for client-side server state when interactive data fetching is required.
- Zustand for limited client application state.
- React Hook Form.
- Zod.
- Orval-generated API client.

## 5.3 Admin application

Use:

- Next.js.
- TypeScript.
- React.
- Tailwind CSS.
- shared UI package.
- primarily client-side application behavior after authentication.
- TanStack Query.
- React Hook Form.
- Zod.
- Orval-generated API client.
- Zustand only for real client-side/global UI state.

The admin app does **not** need SEO.

Do not force SSR into admin screens without a concrete reason.

## 5.4 Backend

Use:

- NestJS.
- Fastify adapter.
- REST.
- OpenAPI.
- Swagger generation in non-production/protected environments as appropriate.
- Zod and/or Nest validation strategy consistently; do not duplicate contradictory validation.
- Structured service/repository/domain separation where useful.
- PostgreSQL.

## 5.5 ORM

Use **Drizzle ORM**.

Use:

- `drizzle-orm`
- `drizzle-kit`

Reasons:

- Strong PostgreSQL alignment.
- Explicit SQL behavior.
- Transparent transactions.
- Good fit for concurrency-sensitive logic.
- Easier reasoning about constraints, indexes, locking, and atomic updates.

Do not hide critical data-integrity behavior behind generic CRUD abstractions.

## 5.6 API contract generation

Use:

- NestJS OpenAPI as API contract source.
- Orval for generated TypeScript clients.
- Orval-generated TanStack Query hooks where practical.
- Zod generation where it reduces duplication safely.

The frontend must not manually recreate API response/request types that already exist in generated contracts.

## 5.7 Database

Use PostgreSQL.

Recommended managed provider:

- Neon PostgreSQL.

Other providers can be used if required by deployment constraints, but PostgreSQL remains the database contract.

## 5.8 File/object storage

Use:

- Cloudflare R2

or another S3-compatible object store.

Do not store large file binaries directly in PostgreSQL.

## 5.9 Deployment

Recommended:

```text
apps/web    → Vercel
apps/admin  → Vercel
apps/api    → container hosting / Render / Railway / Fly.io / VPS
PostgreSQL  → Neon
Files       → Cloudflare R2
```

The backend should not depend on Vercel-specific runtime behavior.

---

# 6. PUBLIC WEBSITE RENDERING STRATEGY

Do not use one rendering strategy everywhere.

Use the correct rendering mode by page type.

Recommended approach:

| Area | Strategy |
|---|---|
| Homepage | ISR / cached server rendering |
| About | Static / ISR |
| Contact | Static + client form |
| Brand listing | ISR |
| Brand detail | ISR |
| Category listing | ISR |
| Product detail | ISR |
| Furniture landing pages | ISR |
| Project gallery | ISR |
| Project detail | ISR |
| Search | dynamic server/client hybrid |
| Quote list | client-side |
| Quote submission | client-side + API |
| Customer-specific data | dynamic |
| Admin | primarily CSR |

Avoid unnecessary per-request SSR for catalogue pages that change infrequently.

---

# 7. INFORMATION ARCHITECTURE

The source brief defines the main navigation.

At minimum the public site should support:

```text
Home
Laboratory Products
Furniture
Brands
Projects
About Us
Contact
Request a Quote
```

The exact final labels must follow the source brief and approved localization.

## 7.1 Home

Home should include the sections required by the source brief, including:

- Primary value proposition.
- Laboratory products CTA.
- Furniture CTA.
- Product/category highlights.
- Featured brands.
- Featured range.
- Approved projects/gallery.
- Company introduction.
- Quote CTA / quote form entry point.
- WhatsApp/contact access where required.

## 7.2 Laboratory products

Must support:

- Category browsing.
- Brand browsing.
- Search.
- Product detail.
- Variant selection.
- Specifications.
- Data sheet/media where approved.
- Quote list.

## 7.3 Furniture

Must support the furniture categories defined in the business brief.

Do not invent unsupported furniture businesses.

Each project-oriented section should present:

- What Albayan provides.
- Typical options.
- What customer information is needed.
- Related project examples.
- RFQ CTA.

## 7.4 Brands

Brand listing must be data-driven.

Brand detail should support:

- Brand identity/logo if approved.
- Brand description.
- Relevant product categories.
- Product results.
- Search/filter.
- Quote CTA.

Do not make unsupported claims such as:

```text
Official distributor
Authorized distributor
Exclusive agent
In stock locally
```

unless the source business data explicitly confirms them.

## 7.5 Projects

Projects must be data-driven.

Each project may contain:

- Project title.
- City.
- Room/project type.
- Requirement summary.
- Scope.
- Materials.
- Approved drawings.
- Finished images.
- Detail image.
- Similar-project CTA.

Only publish real projects when approved.

Proposed/concept projects must be clearly distinguishable from completed work.

---

# 8. DESIGN SYSTEM

The source brief defines the core brand palette.

Use:

```text
Navy  : #153654
Teal  : #00766F
Mint  : #E5F3F1
White : #FFFFFF
```

## 8.1 Visual principles

The site should feel:

- Professional.
- Scientific.
- Technical.
- Trustworthy.
- Modern.
- Clean.
- Commercial.
- Spacious.
- Premium without looking luxury-fashion oriented.
- Appropriate for Saudi B2B customers.
- Appropriate for education and institutional buyers.

Avoid:

- AI-looking neon gradients.
- Excessive glassmorphism.
- Random 3D blobs.
- Unnecessary cyberpunk styling.
- Over-animation.
- Cartoonish laboratory graphics.
- Generic SaaS-dashboard aesthetics on the public site.
- Too much dark background.
- Excessive decorative icons.

## 8.2 White space

Use generous white space as required by the brief.

Do not overcrowd catalogue cards or project pages.

## 8.3 Typography

Choose readable English and Arabic font families.

The exact final font can be selected during implementation, but it must:

- render Arabic correctly;
- support regular/medium/semibold/bold;
- remain readable in technical product tables;
- avoid visual mismatch between English and Arabic.

## 8.4 Responsive behavior

Design mobile-first but optimize for:

- mobile phones;
- tablets;
- laptops;
- desktop screens.

Primary CTAs must remain clear on small screens.

WhatsApp must never overlap the submit button.

---

# 9. INTERNATIONALIZATION / RTL

Use route-aware or locale-aware internationalization.

Recommended URL structure:

```text
/en/...
/ar/...
```

or equivalent robust locale routing.

## 9.1 Translation rules

Business content must support English and Arabic fields.

Example:

```text
name_en
name_ar
description_en
description_ar
```

At the domain layer, use a cleaner localized structure where possible.

Do not translate:

- product model numbers;
- catalogue numbers;
- technical codes;
- SKUs;
- phone numbers;
- dimensions;
- scientific units;

unless there is a valid localization reason.

## 9.2 RTL rules

Arabic pages must:

- use `dir="rtl"`;
- flip layout where appropriate;
- keep technical tables usable;
- keep product codes readable;
- keep mixed Arabic/English text stable;
- handle icons directionally;
- properly align breadcrumbs and pagination.

Test both languages manually.

---

# 10. CUSTOM ADMIN / CMS

No separate third-party CMS is required.

The custom `apps/admin` is both:

1. the operational admin dashboard; and
2. the CMS/content-management interface.

## 10.1 Admin modules

At minimum:

```text
Dashboard
Products
Product Variants
Categories
Brands
Furniture Categories
Projects
Media
RFQs / Quotations Requests
Service Enquiries
Contact Enquiries
Website Content
SEO
Translations
Admin Users
Roles / Permissions
Settings
Audit Logs
```

Only include modules that map to real business requirements.

## 10.2 Product management

Admin must support:

- Create product.
- Edit product.
- Archive/unpublish product.
- Delete only where safe.
- Select brand.
- Select categories.
- Product code/catalogue number.
- Localized names.
- Localized descriptions.
- Technical specifications.
- Images.
- Data sheets.
- Variants.
- Pack size.
- Material.
- Closure.
- Sterility.
- Compatibility.
- Other category-specific attributes.
- SEO metadata.
- Publishing state.

Avoid hardcoding every attribute into one enormous product table.

Use normalized/common fields plus structured attributes where appropriate.

## 10.3 Brand management

Admin must support:

- Brand name.
- Slug.
- Logo.
- Description.
- Status.
- Approved claims.
- Sort order.
- SEO data.
- Associated products.

## 10.4 Category management

Support:

- Parent/child categories if needed.
- Localized names.
- Localized descriptions.
- Slug.
- Image/icon.
- Sort order.
- Visibility.
- SEO metadata.

Prevent circular parent-child category relationships.

## 10.5 Project management

Support:

- Project title.
- Project type/category.
- City.
- Localized description.
- Requirement summary.
- Scope.
- Materials.
- Images.
- Drawings.
- Completion status.
- Published/unpublished.
- Concept/completed classification.
- SEO metadata.

## 10.6 Website content

Editable content may include:

- Homepage headline.
- Homepage intro.
- CTA labels.
- Featured categories.
- Featured brands.
- Featured projects.
- About content.
- Vision.
- Mission.
- Contact details.
- Footer.
- WhatsApp starter text.
- SEO defaults.

Do not turn every tiny label into a DB row unnecessarily.

Keep stable application UI copy in localization files when appropriate.

---

# 11. RFQ / QUOTATION SYSTEM

This is the core commercial workflow.

## 11.1 RFQ types

Support at least:

```text
LAB_PRODUCTS
FURNITURE_PROJECT
COMBINED
EQUIPMENT_SERVICE
```

Names can differ internally but must preserve the business meaning.

## 11.2 Product RFQ

Customer should be able to submit:

- Product.
- Product code.
- Brand.
- Variant.
- Specification.
- Quantity.
- Unit.
- Pack vs piece distinction.
- Notes.
- Multiple rows.
- File upload instead of manual rows where allowed.

## 11.3 Furniture RFQ

Capture:

- Room/project type.
- Seat count / quantities where applicable.
- Dimensions.
- Units.
- Materials/preferences.
- Site city/location.
- Installation needs.
- Plan.
- Sketch.
- Photos.
- Notes.

## 11.4 Equipment service RFQ

Capture:

- Equipment type.
- Manufacturer.
- Model.
- Issue/problem.
- Site location.
- Nameplate photo.
- Contact information.

Do not promise service availability until validated by business rules.

## 11.5 Contact data

At minimum:

- Name.
- City.
- Phone or email.
- Company optional.
- Department optional.
- Preferred contact language optional.

Validation should follow the source brief.

## 11.6 Submission

On successful submission:

1. Validate request.
2. Ensure idempotency.
3. Persist RFQ.
4. Persist line items.
5. Persist file metadata/links.
6. Generate a stable reference number.
7. Persist initial status/history.
8. Trigger notification/email after database commit.
9. Return success/reference to client.

Never return a reference number before the RFQ transaction succeeds.

---

# 12. RFQ STATUS MODEL

Recommended statuses:

```text
SUBMITTED
UNDER_REVIEW
NEEDS_INFORMATION
QUOTATION_PREPARED
CONTACTED
CLOSED_WON
CLOSED_LOST
CANCELLED
```

Do not expose internal statuses publicly unless intentionally designed.

Track status history.

Recommended fields:

```text
status_history
- id
- rfq_id
- previous_status
- next_status
- changed_by
- note
- created_at
```

---

# 13. QUOTE LIST / RFQ BASKET

The public website may maintain a quote list similar to a shopping cart, but it is **not a payment cart**.

Store temporary selection in client state and optionally local persistence.

Use Zustand for this state.

Suggested state:

```text
quoteItems
- productId
- variantId
- quantity
- unit
- notes
```

Rules:

- Deduplicate identical product/variant rows when appropriate.
- Never trust client-side quantities or IDs blindly on submission.
- Revalidate products/variants server-side.
- Preserve manually entered items when the source brief allows them.

---

# 14. STATE MANAGEMENT RULES

## 14.1 TanStack Query

TanStack Query owns server state.

Use it for:

- Product API results.
- Brands.
- Categories.
- Projects.
- RFQs.
- Admin lists.
- Search results.
- Mutations.
- Cache invalidation.

Do not mirror API data into Zustand without a real need.

## 14.2 Zustand

Zustand owns app/client state only.

Good uses:

- Quote basket.
- Drawer state.
- Wizard progress.
- Unsaved temporary selections.
- UI preferences.

Bad uses:

- API catalogue cache.
- RFQ list fetched from server.
- Product list already managed by TanStack Query.

## 14.3 URL state

Filters that users should share/bookmark should be represented in URL search parameters where practical.

Examples:

```text
?q=centrifuge
&brand=abdos
&category=centrifuge-ware
&page=2
```

---

# 15. FORM RULES

Use:

```text
React Hook Form + Zod
```

for frontend forms.

Rules:

- Forms must be typed.
- Validation must be explicit.
- Error messages must be human readable.
- Arabic errors must be localized.
- Server errors must map back to fields where possible.
- Do not rely on HTML `required` alone.
- Do not disable backend validation because frontend validates.

For multi-step forms:

- Preserve entered values.
- Do not lose data on validation failure.
- Do not clear form after failed submission.
- Do not upload large files unnecessarily before validation unless using a controlled presigned-upload workflow.

---

# 16. OPENAPI + ORVAL CONTRACT RULES

The backend API is the source of truth for network contracts.

Pipeline:

```text
NestJS DTO / schema
        ↓
OpenAPI
        ↓
orval generate
        ↓
packages/api-client
        ↓
web + admin
```

Rules:

- Do not manually duplicate API DTOs in frontend.
- Do not edit generated Orval files manually.
- Generated files must have a clear header.
- CI must detect out-of-date generated API clients.
- API breaking changes require intentional version/migration consideration.
- Keep generated code isolated from handwritten wrappers.

---

# 17. API DESIGN RULES

Use REST conventions.

Examples:

```text
GET    /api/v1/products
GET    /api/v1/products/:id
POST   /api/v1/admin/products
PATCH  /api/v1/admin/products/:id
DELETE /api/v1/admin/products/:id

GET    /api/v1/brands
GET    /api/v1/categories

POST   /api/v1/rfqs
GET    /api/v1/admin/rfqs
GET    /api/v1/admin/rfqs/:id
PATCH  /api/v1/admin/rfqs/:id/status
```

Do not expose admin mutation APIs anonymously.

## 17.1 Response shape

Use a consistent response style.

Do not wrap everything in meaningless nested:

```json
{
  "data": {
    "data": {
      "data": {}
    }
  }
}
```

Use simple, predictable structures.

## 17.2 Error format

Standardize application errors.

Example:

```json
{
  "statusCode": 409,
  "code": "PRODUCT_VERSION_CONFLICT",
  "message": "This product has been modified by another user.",
  "details": {}
}
```

Never expose stack traces in production.

---

# 18. PAGINATION

Pagination must be implemented at the query/API level.

Do not fetch thousands of records and paginate only in the browser.

## 18.1 Cursor pagination

Prefer cursor pagination for:

- Large product feeds.
- RFQs.
- Audit logs.
- Status histories.
- Activity streams.

Example:

```json
{
  "items": [],
  "nextCursor": "opaque-value",
  "hasMore": true
}
```

Cursors should be opaque to clients.

## 18.2 Offset/page pagination

Use page/limit where users need explicit page navigation, especially admin tables.

Example:

```text
?page=3&pageSize=50
```

Return:

```json
{
  "items": [],
  "page": 3,
  "pageSize": 50,
  "total": 812,
  "totalPages": 17
}
```

## 18.3 Sorting

All paginated lists must use deterministic sorting.

Avoid:

```sql
ORDER BY created_at DESC
```

alone when duplicate timestamps are possible.

Prefer:

```sql
ORDER BY created_at DESC, id DESC
```

---

# 19. DATABASE DESIGN

Use normalized relational design.

Core entities may include:

```text
admin_users
roles
permissions
admin_user_roles

brands
categories
products
product_categories
product_variants
product_media
product_documents

furniture_categories

projects
project_media

rfqs
rfq_items
rfq_attachments
rfq_status_history

service_enquiries

media_assets

content_pages / configurable_content
site_settings

idempotency_records
audit_logs
refresh_sessions
```

Exact schema must be derived from the business brief and implementation needs.

---

# 20. DATABASE CONSTRAINT RULES

The database must enforce real invariants.

Use:

- Primary keys.
- Unique constraints.
- Foreign keys.
- Check constraints.
- Not-null constraints.
- Partial indexes where useful.
- Proper indexes.
- Transactions.

Never rely only on application code for uniqueness.

Examples:

```text
brand.slug unique
product.slug unique
product.code unique when business rules require
rfq.reference_number unique
admin_user.email unique
idempotency(actor_id, key) unique
```

Use soft-delete/archive only where appropriate.

Do not add `deleted_at` blindly to every table.

---

# 21. TRANSACTIONS AND ATOMICITY

Business operations must be atomic where partial completion would corrupt the system.

Example RFQ creation:

```text
BEGIN

create rfq
create rfq items
link finalized attachments
create reference number
create status history

COMMIT
```

On failure:

```text
ROLLBACK
```

External email/notification calls should not make the database transaction depend on a slow network call.

Persist first, commit, then trigger external side effects using a reliable post-commit strategy.

---

# 22. RACE CONDITION RULES

Concurrency must be considered explicitly.

Never use patterns such as:

```text
read current value
+ 1 in JS
write new value
```

for unique counters.

Use database-safe mechanisms.

Examples:

- sequences;
- unique constraints + retry;
- atomic updates;
- row locks;
- compare-and-swap;
- optimistic concurrency.

---

# 23. OPTIMISTIC CONCURRENCY

Important admin-editable records should support concurrency protection.

Recommended:

```text
version integer not null default 1
```

Update pattern:

```sql
UPDATE products
SET ...,
    version = version + 1
WHERE id = :id
AND version = :expectedVersion;
```

If zero rows update:

```text
409 Conflict
```

Admin should be informed that another user changed the record.

Do not silently overwrite newer edits.

---

# 24. IDEMPOTENCY

Critical create/action endpoints must support idempotency.

At minimum consider:

```text
POST /rfqs
POST /uploads/finalize
POST /admin/products
POST /admin/projects
```

especially where retries can create duplicates.

Client sends:

```http
Idempotency-Key: <uuid>
```

Store:

```text
id
actor_id / anonymous_context
key
method
route
request_hash
status
response_status
response_body
created_at
expires_at
```

Rules:

- Same key + same request → return stored result.
- Same key + materially different request → reject.
- Put a uniqueness constraint around key scope.
- Handle concurrent duplicate requests safely.

---

# 25. AUTHENTICATION

Public catalogue browsing must not require login.

Admin requires authentication.

Recommended admin auth:

```text
short-lived access token
+
rotating refresh session/token
```

Use asymmetric JWT signing.

Preferred:

- EdDSA if supported operationally;
- otherwise RS256.

Use `kid` in JWT header for key rotation.

Example:

```json
{
  "alg": "EdDSA",
  "kid": "auth-2026-01"
}
```

## 25.1 Token storage

For browser admin:

- Secure.
- HttpOnly.
- SameSite.
- Proper CSRF model.
- No long-lived refresh token in localStorage.

## 25.2 Refresh security

Implement:

- refresh token rotation;
- refresh-session persistence;
- revocation;
- reuse detection where practical;
- logout invalidation;
- expiry.

---

# 26. AUTHORIZATION / RBAC

Admin permissions should be explicit.

Example permissions:

```text
products.read
products.create
products.update
products.delete

brands.manage
categories.manage
projects.manage
content.manage
media.manage

rfqs.read
rfqs.update
rfqs.export

users.manage
roles.manage
settings.manage
audit.read
```

Do not rely only on hiding buttons.

Backend must enforce every protected permission.

---

# 27. SECURITY RULES

Implement security deliberately.

At minimum:

- input validation;
- output encoding;
- safe headers;
- CORS restrictions;
- rate limiting;
- CSRF protection where relevant;
- secure cookie settings;
- password hashing;
- upload validation;
- MIME validation;
- size limits;
- file-name sanitization;
- object key generation;
- SQL injection prevention through parameterization;
- no secrets in source code;
- no secrets in frontend bundle;
- no stack traces in production;
- no raw DB errors to users;
- environment validation on startup.

Consider:

- Helmet.
- Fastify security plugins.
- throttling.
- IP/user-based limits for public RFQ endpoints.

---

# 28. PASSWORD RULES

If admin password authentication is used:

- Use Argon2id if available.
- Never store plaintext.
- Never log passwords.
- Do not implement reversible encryption for passwords.
- Support forced reset if needed.
- Apply reasonable login rate limits.

---

# 29. FILE UPLOADS

RFQs may include:

- Excel.
- PDF.
- Drawings.
- Images.
- Nameplate photos.

## 29.1 Upload architecture

Prefer direct-to-object-storage presigned uploads for large files.

Typical flow:

```text
client
  ↓
request upload authorization
  ↓
API validates intended file metadata
  ↓
API returns presigned upload
  ↓
client uploads to R2
  ↓
client finalizes upload
  ↓
API verifies object metadata
  ↓
attachment linked to RFQ
```

## 29.2 Upload security

Validate:

- extension;
- actual MIME where possible;
- file size;
- allowed content types;
- ownership;
- upload expiry.

Never trust original file names as storage keys.

Use generated object keys.

Private RFQ attachments must not be publicly enumerable.

Use signed download URLs for authorized admin access.

---

# 30. MEDIA MANAGEMENT

Public product/project images may use CDN/public delivery.

Private RFQ files must use protected delivery.

Store metadata:

```text
id
storage_key
bucket
visibility
mime_type
size_bytes
checksum
original_filename
created_by
created_at
```

Do not persist temporary signed URLs.

Persist object keys.

---

# 31. SEARCH

Initial search can be PostgreSQL-backed.

Search should support reasonable matching across:

- product name;
- product code;
- catalogue number;
- brand;
- category;
- useful specifications.

Do not introduce Elasticsearch/Typesense/Meilisearch unless PostgreSQL search becomes inadequate.

Design the API so search implementation can evolve later.

---

# 32. FILTERING

Product catalogue should support filters relevant to actual product data.

Possible examples:

- brand;
- category;
- volume;
- material;
- sterility;
- pack size;
- capacity;
- compatibility.

Do not create meaningless generic filters.

Filter availability should be derived from category/product attributes.

---

# 33. SEO

The public website must be SEO-ready.

Implement:

- unique page titles;
- meta descriptions;
- canonical URLs;
- robots directives;
- sitemap;
- Open Graph;
- social metadata;
- structured data where appropriate;
- descriptive image alt text;
- clean slugs;
- localized alternates / hreflang;
- correct Arabic metadata.

Product/category/project pages must not all reuse the same title.

Do not index admin routes.

---

# 34. ACCESSIBILITY

Target strong WCAG-oriented behavior.

At minimum:

- semantic HTML;
- keyboard navigation;
- visible focus;
- form labels;
- accessible errors;
- alt text;
- correct heading hierarchy;
- sufficient contrast;
- accessible dialogs;
- screen-reader-friendly buttons;
- language attributes;
- RTL accessibility.

Do not use clickable `div` elements when a button/link is appropriate.

---

# 35. PERFORMANCE

Targets:

- Fast public first load.
- Optimized images.
- Lazy loading where appropriate.
- Minimal client JS on static content.
- Avoid hydrating entire pages unnecessarily.
- Cache catalogue data intelligently.
- Use Next image optimization or appropriate CDN transformations.
- Prevent N+1 API/database queries.
- Paginate large lists.
- Add DB indexes based on real query patterns.

Do not prematurely cache sensitive admin data at CDN level.

---

# 36. CACHE STRATEGY

Public content can be cached.

Potential layers:

```text
Next.js render cache
CDN
API cache where appropriate
database query optimization
```

Rules:

- Cache only data safe to cache.
- Invalidate/revalidate after admin publishing changes.
- Do not cache private RFQ/admin responses publicly.
- Avoid stale critical content when explicitly updated.

---

# 37. CONTENT PUBLISHING MODEL

For editable public data, support publishing state.

Suggested:

```text
DRAFT
PUBLISHED
ARCHIVED
```

Public APIs only return published content unless preview mode is explicitly authorized.

Do not expose drafts accidentally.

---

# 38. AUDIT LOGGING

Admin mutations should produce audit logs for important entities.

Track:

```text
actor
action
entity_type
entity_id
before/after summary or diff where practical
ip/user agent if appropriate
timestamp
```

Examples:

```text
PRODUCT_CREATED
PRODUCT_UPDATED
PRODUCT_ARCHIVED
RFQ_STATUS_CHANGED
PROJECT_PUBLISHED
ADMIN_ROLE_CHANGED
```

Never place passwords, secrets, raw tokens, or private file contents in audit logs.

---

# 39. OBSERVABILITY

Use structured logging.

Include:

- request ID/correlation ID;
- route;
- method;
- response status;
- duration;
- authenticated actor ID where appropriate;
- error code.

Do not log sensitive form data unnecessarily.

Recommended production capabilities:

- error tracking;
- logs;
- health endpoint;
- readiness endpoint;
- metrics if needed.

---

# 40. REQUEST CORRELATION

Every request should receive or propagate a request/correlation ID.

Return it in error responses or headers where helpful.

This is valuable for debugging RFQ failures.

---

# 41. EMAIL / NOTIFICATIONS

RFQ submission should notify the sales team.

Use a service such as:

- Brevo;
- transactional SMTP provider.

Do not hardwire one provider deeply into domain logic.

Create an abstraction:

```text
NotificationService
EmailService
```

Email failure after RFQ persistence should **not delete the RFQ**.

Log/retry appropriately.

---

# 42. WHATSAPP

The brief requests WhatsApp access.

Initial implementation should use standard WhatsApp deep links.

Do not integrate WhatsApp Business API unless explicitly required.

Make starter message configurable.

---

# 43. REFERENCE NUMBER GENERATION

RFQs require a reliable reference.

Example pattern:

```text
AB-RFQ-2026-000123
```

Exact format can be approved later.

Requirements:

- unique;
- concurrency-safe;
- stable;
- generated server-side;
- not derived from unsafe `MAX(id) + 1`.

---

# 44. DATA MODEL GUIDANCE

## 44.1 Brand

Possible fields:

```text
id
slug
name_en
name_ar
description_en
description_ar
logo_media_id
status
sort_order
seo_title_en
seo_title_ar
seo_description_en
seo_description_ar
created_at
updated_at
version
```

## 44.2 Product

Possible fields:

```text
id
slug
code
brand_id
name_en
name_ar
short_description_en
short_description_ar
description_en
description_ar
status
featured
search_text
seo...
created_at
updated_at
version
```

## 44.3 Product variant

Possible fields:

```text
id
product_id
sku_or_item_code
label_en
label_ar
pack_size
material
capacity
sterility
closure
compatibility
attributes_jsonb
status
created_at
updated_at
version
```

Use JSONB for truly variable attributes, not as an excuse to avoid relational modeling.

## 44.4 RFQ

Possible fields:

```text
id
reference_number
type
status
name
company
department
city
phone
email
preferred_language
preferred_delivery_date
notes
submitted_at
created_at
updated_at
version
```

## 44.5 RFQ item

```text
id
rfq_id
product_id nullable
variant_id nullable
manual_product_name nullable
brand_text nullable
specification_text
quantity
unit
notes
```

Manual rows are useful for catalogue items not yet in the DB if the source flow allows them.

---

# 45. DATABASE MIGRATIONS

Rules:

- Every schema change requires a migration.
- Never edit production DB manually as the normal deployment path.
- Migration names must be descriptive.
- Review destructive migrations.
- Backward-compatible migrations are preferred.
- Separate expand and contract phases for risky schema changes.
- CI should validate migration consistency.
- Seed data must not overwrite production content.

---

# 46. SEEDING

Seed only:

- base roles;
- permissions;
- required system configuration;
- development/demo content.

Do not treat seeded demo product data as verified business content.

The source brief/company-approved data must drive production catalogue content.

---

# 47. API VERSIONING

Start with:

```text
/api/v1
```

Do not version every internal refactor.

Version only when public contract compatibility requires it.

---

# 48. ADMIN UX

Admin UX must be efficient.

Use:

- search;
- filters;
- pagination;
- status chips;
- clear forms;
- unsaved-change warnings;
- confirmation for destructive actions;
- toast/inline feedback;
- loading skeletons;
- accessible modals/drawers.

Avoid nested scrollbars where possible.

Do not show raw database IDs unless useful.

---

# 49. DELETION STRATEGY

Prefer archive/unpublish for business content.

Hard delete only when:

- safe;
- unreferenced;
- explicitly allowed.

RFQs should generally not be hard-deleted through ordinary admin UI.

Use data-retention rules later if required.

---

# 50. ERROR HANDLING

Frontend must handle:

- network timeout;
- validation errors;
- unauthorized;
- forbidden;
- not found;
- conflict;
- server error;
- upload failure;
- partial upload;
- stale version.

User-facing errors should be actionable.

Example:

```text
This product was updated by another administrator. Refresh the page to review the latest version before saving.
```

is better than:

```text
Error 409
```

---

# 51. LOADING STATES

Every network-bound UI must have:

- loading state;
- error state;
- empty state;
- success state.

Do not render blank areas while data loads.

---

# 52. EMPTY STATES

Examples:

- No products in category.
- No search results.
- No RFQs yet.
- No projects published.
- No attachments.

Empty states should explain the next action.

---

# 53. SEARCH FAILURE UX

If product search does not find an item, offer a flow equivalent to:

```text
Send us your item code
```

as required by the business brief.

This should lead to an RFQ/manual item flow rather than a dead end.

---

# 54. PRODUCT VARIANT BEHAVIOR

When a user selects a variant:

- preserve selected variant in quote list;
- show verified variant data;
- do not mix specifications from another variant;
- do not infer unavailable stock;
- do not invent compatibility.

---

# 55. DATA VERIFICATION RULES

The source brief emphasizes that product claims must be verified.

Therefore:

- manufacturer;
- pack size;
- sterility;
- compatibility;
- ratings;
- model codes;
- distributor/authorization status;

must not be guessed.

Admin should permit incomplete/unpublished data until verified.

---

# 56. CLAIMS AND LEGAL CONTENT

Do not publish:

- universal load ratings;
- chemical resistance claims;
- fixed warranties;
- manufacturer authorization;
- local stock claims;

unless explicitly approved and documented.

Keep the system capable of storing approved claim text separately from generic marketing text.

---

# 57. PRIVACY

RFQ/contact forms collect personal/business data.

Implement:

- privacy notice;
- consent if legally required;
- secure storage;
- restricted admin access;
- protected attachments.

Do not expose submitted RFQs through guessable public URLs.

---

# 58. RATE LIMITING / ABUSE PREVENTION

Public forms should have abuse controls.

Use combinations of:

- IP rate limiting;
- request fingerprint/session;
- server-side validation;
- optional CAPTCHA only if abuse justifies it;
- upload rate/size restrictions.

Do not make legitimate Saudi B2B customers solve excessive CAPTCHA challenges unnecessarily.

---

# 59. TESTING STRATEGY

Testing is mandatory.

## 59.1 Unit tests

Cover:

- domain rules;
- reference generation;
- permission checks;
- validation helpers;
- pagination logic;
- idempotency behavior;
- status transitions.

## 59.2 Integration tests

Use a real/ephemeral PostgreSQL database where practical.

Test:

- migrations;
- constraints;
- transactions;
- duplicate requests;
- race-sensitive operations;
- RFQ persistence;
- status history;
- auth refresh.

## 59.3 API/e2e tests

Test important flows:

```text
submit product RFQ
submit furniture RFQ
upload attachment
admin login
admin create product
admin publish product
admin update RFQ status
permission denial
conflict handling
```

## 59.4 Frontend tests

Use component/integration tests for:

- quote list;
- product filters;
- forms;
- validation;
- admin edit forms;
- localization;
- RTL layout-sensitive components.

## 59.5 Full browser tests

Use Playwright for critical journeys.

At minimum:

1. Browse product.
2. Select variant.
3. Add to quote.
4. Add another item.
5. Fill customer data.
6. Upload allowed file.
7. Submit.
8. See successful reference.
9. Log into admin.
10. Find RFQ.
11. Open attachments.
12. Update status.

Also test Arabic.

---

# 60. CONCURRENCY TESTS

Write tests that deliberately run parallel requests for:

- RFQ submission with same idempotency key;
- reference generation;
- product concurrent updates;
- duplicate slug creation;
- attachment finalization.

Do not claim race-condition safety without tests.

---

# 61. SECURITY TESTS

Test:

- invalid JWT;
- expired JWT;
- revoked refresh session;
- permission bypass;
- oversized upload;
- invalid file type;
- malformed IDs;
- unauthorized private attachment access;
- rate-limit behavior;
- XSS-sensitive content rendering.

---

# 62. TYPE SAFETY

Use TypeScript strict mode.

Disallow casual use of:

```ts
any
as any
@ts-ignore
```

If an escape hatch is required, document why.

Generated API types should flow into frontend hooks/forms.

---

# 63. LINTING / FORMATTING

Centralize:

- ESLint.
- Prettier or consistent formatter.
- TypeScript config.
- Tailwind config.

CI must fail for:

- lint errors;
- type errors;
- invalid formatting if formatting is enforced;
- broken tests.

---

# 64. IMPORT BOUNDARIES

Use clear package boundaries.

Do not import:

```text
apps/api/src/internal/...
```

from frontend apps.

Do not import:

```text
apps/web/...
```

into admin.

Packages should expose public entry points.

---

# 65. SHARED UI RULES

`packages/ui` contains reusable primitives and generic composites.

Examples:

```text
Button
Input
Select
Textarea
Dialog
Sheet
Tabs
Accordion
Table primitives
Pagination
FileUpload
FormField
Badge
Skeleton
EmptyState
Alert
Breadcrumb
```

Do not dump page-specific business components into shared UI.

Example:

```text
ProductHeroForAlbayan
```

belongs in the relevant app unless truly reusable.

---

# 66. DESIGN TOKEN RULES

Centralize:

- colors;
- radii;
- shadows;
- spacing;
- typography;
- breakpoints.

Use CSS variables/design tokens.

Do not hardcode random hex colors repeatedly.

---

# 67. COMPONENT RULES

Components should:

- be focused;
- have typed props;
- avoid giant 1000-line components;
- separate data fetching from pure UI where useful;
- avoid prop drilling when composition is better;
- not overuse global state.

---

# 68. BACKEND MODULE BOUNDARIES

Suggested Nest modules:

```text
AuthModule
AdminUsersModule
RolesModule

ProductsModule
BrandsModule
CategoriesModule
ProjectsModule
ContentModule
MediaModule

RfqsModule
ServiceEnquiriesModule

UploadsModule
NotificationsModule
AuditModule
HealthModule
```

Do not create a module for every tiny table.

---

# 69. BACKEND LAYERING

Recommended:

```text
Controller
  ↓
Application/service
  ↓
Repository/data access
  ↓
PostgreSQL
```

Business rules should not live directly inside controllers.

Controllers should stay thin.

---

# 70. TRANSACTION BOUNDARIES IN SERVICES

Repositories should not independently begin transactions that make multi-repository operations impossible to coordinate.

Transaction ownership belongs at the business-operation level.

---

# 71. DRIZZLE RULES

Use Drizzle intentionally.

- Keep schema centralized in database package.
- Keep migration generation deterministic.
- Prefer explicit queries for critical operations.
- Use typed SQL when required.
- Avoid an unnecessary repository abstraction that merely renames every Drizzle method.

Abstraction must provide business value.

---

# 72. QUERY PERFORMANCE

For every major list/search query:

- inspect execution plan if slow;
- add relevant indexes;
- avoid wide `SELECT *`;
- fetch only needed fields;
- batch relations;
- avoid N+1.

---

# 73. INDEXING GUIDANCE

Likely indexes:

```text
products(status, brand_id)
products(slug)
products(code)
product_categories(category_id, product_id)
rfqs(status, created_at, id)
rfqs(reference_number)
projects(status, created_at)
brands(slug)
categories(slug)
```

Final indexes must follow real query patterns.

---

# 74. ENVIRONMENT VARIABLES

Validate environment at startup.

Examples:

```text
NODE_ENV
DATABASE_URL

JWT_ACTIVE_KID
JWT_PRIVATE_KEY
JWT_PUBLIC_KEYS_JSON

R2_ACCOUNT_ID
R2_ACCESS_KEY_ID
R2_SECRET_ACCESS_KEY
R2_BUCKET
R2_PUBLIC_BASE_URL

BREVO_API_KEY
SALES_EMAIL

WEB_URL
ADMIN_URL
API_URL

CORS_ALLOWED_ORIGINS
```

Do not expose server secrets through `NEXT_PUBLIC_*`.

---

# 75. ENVIRONMENT FILE RULES

Provide:

```text
.env.example
```

with placeholders only.

Never commit real secrets.

---

# 76. CI PIPELINE

CI should run:

```text
pnpm install --frozen-lockfile
lint
typecheck
unit tests
integration tests
build
openapi generation/check
orval generation/check
migration validation
```

If generated files are committed, CI should fail when regeneration creates a diff.

---

# 77. DEPLOYMENT STRATEGY

Use independent deployability for:

- web;
- admin;
- api.

Turborepo caching should avoid rebuilding unaffected packages where possible.

Deployment must support monorepo root correctly.

---

# 78. HEALTH CHECKS

API should expose:

```text
GET /health/live
GET /health/ready
```

Readiness can validate critical dependencies carefully.

Do not expose secrets or full DB details in health responses.

---

# 79. BACKUPS / RECOVERY

Production PostgreSQL should have automated backups according to provider capability.

R2/object storage must have retention/version strategy as appropriate.

Migration/deployment process must consider rollback.

---

# 80. CONTENT MIGRATION / INITIAL DATA ENTRY

Initial content must be extracted from the client-provided brief and approved source material.

Do not scrape random third-party websites to populate product claims unless client explicitly requests and verifies that data.

Create an import pathway if the initial product catalogue is large.

Possible import:

```text
CSV/XLSX → validation preview → import
```

But do not delay MVP unnecessarily if initial dataset is manageable.

---

# 81. IMPORT SAFETY

If catalogue import is implemented:

- validate rows;
- show errors;
- do not partially corrupt data;
- support dry-run;
- identify duplicates;
- transactionally import logical batches;
- preserve row-level error reporting.

---

# 82. ADMIN DASHBOARD METRICS

Keep metrics relevant.

Possible:

- RFQs today.
- RFQs this week.
- RFQs by status.
- New product enquiries.
- Furniture enquiries.
- Service enquiries.
- Most-requested products/categories.

Do not build vanity analytics without business need.

---

# 83. ANALYTICS

Public analytics can be added using privacy-conscious tooling.

Track meaningful events:

```text
product_view
search
add_to_quote
quote_started
quote_submitted
whatsapp_clicked
contact_clicked
project_view
```

Do not leak RFQ content into analytics event payloads.

---

# 84. SEO + ANALYTICS CONSENT

If analytics/cookies require consent under applicable policy, implement accordingly.

Do not block basic site functionality behind analytics consent.

---

# 85. PUBLIC CONTACT DETAILS

The original brief contains official contact information.

Those values must be taken from the attached brief or approved configuration.

Do not invent new phone numbers, emails, addresses, map locations, or domains.

---

# 86. DOMAIN / URL RULES

Public URL slugs should be clean.

Examples:

```text
/en/products/centrifuge-tubes
/en/brands/abdos
/en/furniture/laboratory
/en/projects/example-project
```

Do not put database UUIDs in primary SEO URLs unless necessary.

---

# 87. REDIRECTS

When slugs change, preserve SEO with redirects if practical.

Avoid duplicate content.

---

# 88. PROJECT APPROVAL WORKFLOW

Projects may need approval before public publishing.

At minimum support draft/published.

If needed later:

```text
DRAFT
REVIEW
APPROVED
PUBLISHED
ARCHIVED
```

Do not overbuild workflow unless client requests it.

---

# 89. MEDIA ALT TEXT

Admin should support localized alt text for public images.

Important for accessibility and SEO.

---

# 90. MOBILE EXPERIENCE

The website must be fully usable on phones.

Critical mobile flows:

- search;
- category browse;
- product detail;
- quote basket;
- file upload;
- RFQ submission;
- WhatsApp.

Large technical tables must scroll safely without breaking page layout.

---

# 91. TABLE RESPONSIVENESS

For public technical specifications:

- use responsive table or definition-list patterns;
- avoid unreadable tiny text;
- preserve units and codes.

For admin tables:

- allow horizontal scroll if unavoidable;
- keep key columns visible;
- provide responsive card fallback where beneficial.

---

# 92. ANIMATION RULES

Use subtle motion only.

Allowed:

- hover transitions;
- section reveal;
- drawer/modal transitions;
- skeleton loading.

Avoid animation that reduces trust in a scientific/commercial site.

Respect `prefers-reduced-motion`.

---

# 93. IMAGE RULES

Prefer real approved product/project images.

Do not fabricate completed projects.

Do not use misleading images implying products/brands Albayan does not supply.

Use placeholders only in development.

---

# 94. SEARCH ENGINE INDEXING

Index:

- public published pages.

Do not index:

- admin;
- RFQ success references;
- preview pages;
- private attachments;
- internal API docs.

---

# 95. API DOCUMENTATION

OpenAPI should be accurate.

Every endpoint should define:

- auth;
- params;
- query;
- request body;
- response;
- error responses.

Do not let Swagger drift from actual behavior.

---

# 96. STATUS CODES

Use HTTP status codes correctly.

Examples:

```text
200 OK
201 Created
204 No Content
400 Bad Request
401 Unauthorized
403 Forbidden
404 Not Found
409 Conflict
413 Payload Too Large
415 Unsupported Media Type
422 Unprocessable Entity (if adopted consistently)
429 Too Many Requests
500 Internal Server Error
```

---

# 97. DOMAIN ERROR CODES

Use stable machine-readable codes.

Examples:

```text
RFQ_DUPLICATE_REQUEST
PRODUCT_NOT_FOUND
PRODUCT_VERSION_CONFLICT
INVALID_UPLOAD_TYPE
UPLOAD_TOO_LARGE
AUTH_SESSION_REVOKED
PERMISSION_DENIED
```

Frontend should react to codes, not fragile English strings.

---

# 98. STATUS TRANSITION RULES

RFQ status changes should have a transition policy.

Do not allow nonsensical transitions without intent.

Example:

```text
SUBMITTED → UNDER_REVIEW
UNDER_REVIEW → NEEDS_INFORMATION
UNDER_REVIEW → QUOTATION_PREPARED
QUOTATION_PREPARED → CONTACTED
CONTACTED → CLOSED_WON
CONTACTED → CLOSED_LOST
```

Admin override may exist for authorized users with audit log.

---

# 99. DATA OWNERSHIP

The backend/API owns authoritative business data.

Frontend state is never authoritative.

Examples:

- price if added later;
- product status;
- available variant;
- role permissions;
- RFQ state;
- reference number.

---

# 100. DO NOT TRUST CLIENT INPUT

All IDs, values, quantities, status changes, and upload references must be server-validated.

Do not accept:

```text
status=PUBLISHED
role=SUPER_ADMIN
fileKey=somebody-elses-file
```

just because client sends it.

---

# 101. SERIALIZATION

Return explicit DTOs.

Do not serialize raw DB records containing internal/security fields.

---

# 102. DATE/TIME

Store timestamps in UTC.

Display using appropriate locale/time zone.

Use ISO 8601 over API.

Do not store formatted date strings as authoritative dates.

---

# 103. MONEY

The current website is quotation-based and prices may be absent.

If money is added later:

- use integer minor units or exact decimal;
- never floating point for financial values;
- include currency.

Do not introduce a price schema prematurely if business has not approved public pricing.

---

# 104. UNITS

Product/project units should be explicit.

Examples:

```text
piece
pack
box
mL
L
mm
cm
m
kg
```

Do not mix user display labels with normalized unit codes.

---

# 105. PRODUCT ATTRIBUTE MODEL

Avoid two extremes:

1. enormous table with hundreds of nullable columns;
2. everything in unvalidated JSON.

Use:

- common relational columns;
- category-specific structured attributes;
- JSONB where flexibility is genuinely needed;
- application/schema validation for JSONB.

---

# 106. SOFT PUBLISHING / VISIBILITY

Products/categories/brands may have:

```text
is_visible
status
publish_at
```

only if required.

Avoid excessive boolean flags that create contradictory states.

Prefer a clear status model.

---

# 107. ARCHIVAL

Archived content:

- stays in DB;
- is hidden from public;
- remains available to historical RFQs.

Do not break old RFQ references when a product is archived.

---

# 108. HISTORICAL RFQ SNAPSHOTS

RFQ items should preserve enough submitted information to remain understandable even if a product changes later.

Store snapshots such as:

```text
product_name_snapshot
brand_snapshot
variant_snapshot
specification_snapshot
```

where valuable.

Do not depend entirely on current product record for historical RFQ meaning.

---

# 109. ATTACHMENT SNAPSHOTS

Keep attachment metadata stable after RFQ submission.

Do not silently replace customer-uploaded files.

---

# 110. IMMUTABILITY

Certain records should become effectively immutable after creation except controlled fields.

Example:

- RFQ reference number.
- submitted timestamp.
- original attachment.
- audit event.

---

# 111. DATA EXPORT

Admin may need RFQ export later.

Design schema so CSV/XLSX export is possible.

Do not implement unless required for MVP, but avoid architecture that makes it impossible.

---

# 112. CONTENT PREVIEW

If preview is implemented:

- require admin auth;
- do not expose draft content publicly;
- use signed/short-lived preview mechanism.

---

# 113. FEATURE FLAGS

Do not introduce a complex feature-flag platform.

Simple configuration flags may be used for:

- Arabic switch enablement;
- specific brand visibility;
- new modules.

---

# 114. ARABIC LAUNCH RULE

If Arabic content has not been reviewed, do not expose a broken/partial language switch.

The source brief explicitly expects Arabic review before enabling language switching.

---

# 115. CMS TRANSLATION UX

Admin forms should show English and Arabic fields clearly.

Avoid mixing them into one ambiguous field.

Consider tabs:

```text
English | العربية
```

Ensure Arabic textareas render RTL.

---

# 116. SITE SETTINGS

Use a structured settings model for:

- sales email;
- WhatsApp;
- phone;
- business hours;
- map pin;
- default SEO;
- social links;
- enabled locales.

Validate settings strongly.

---

# 117. CONTACT FORM

Contact form must:

- validate;
- rate limit;
- persist or reliably send;
- show success;
- retain data on error;
- offer WhatsApp fallback where appropriate.

---

# 118. ERROR RECOVERY

The source brief requires preserving entered details if submission fails.

Therefore:

- do not clear forms on failed API response;
- retain quote basket;
- retain uploads/finalization state safely;
- allow retry with same idempotency key where correct.

---

# 119. SUCCESS SCREEN

After successful RFQ:

- show reference number;
- confirm receipt;
- provide next-step expectation;
- offer WhatsApp/contact path if appropriate;
- clear temporary quote state only after confirmed success.

---

# 120. DUPLICATE SUBMISSION UX

Disable repeat submit while first request is in flight, but do **not** rely on button disabling for correctness.

Backend idempotency remains mandatory.

---

# 121. ADMIN SESSION UX

Admin should:

- redirect to login on expired auth;
- attempt safe refresh;
- avoid losing unsaved form data unnecessarily;
- support logout.

---

# 122. ADMIN ROUTE PROTECTION

Use both:

- frontend route guarding for UX;
- backend authorization for security.

Frontend guard alone is never enough.

---

# 123. SUPER ADMIN

If a super-admin concept is introduced:

- keep it minimal;
- audit privileged actions;
- do not hardcode email-based super-admin checks.

---

# 124. SLUG GENERATION

Generate slug from approved names, but allow controlled edit.

Validate uniqueness.

Do not silently change public slug every time product title changes.

---

# 125. DUPLICATE CONTENT

Prevent multiple published records representing the same product unintentionally.

Admin should warn on duplicate product code/catalogue number where relevant.

---

# 126. PRODUCT DOCUMENTS

Support manufacturer PDFs/data sheets.

Store:

- title;
- document type;
- version/date if known;
- media reference.

Do not claim a document is current unless verified.

---

# 127. BRAND AUTHORIZATION

If Albayan has authorization letters, model them separately if needed.

Do not transform existence of one authorization into generic authorization for all brands.

---

# 128. FORM FILE TYPES

Allowed MIME/types should be configurable.

Likely:

```text
application/pdf
image/jpeg
image/png
image/webp
application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
application/vnd.ms-excel
```

Do not allow executable files.

---

# 129. FILE SIZE LIMITS

Define explicit limits.

Example initial defaults:

```text
images: 10 MB each
PDF/XLSX: 20 MB each
total RFQ upload cap: configurable
```

Final values should be confirmed operationally.

---

# 130. CDN CACHE HEADERS

Public images/assets can use long-lived cache headers with immutable/versioned keys.

Private attachments must not.

---

# 131. IMAGE PROCESSING

Generate optimized variants/thumbnails for public media if needed.

Keep original approved asset.

Do not degrade technical label images beyond readability.

---

# 132. ADMIN MEDIA LIBRARY

Admin media section should support:

- upload;
- preview;
- metadata;
- usage awareness where possible;
- delete restrictions if referenced.

---

# 133. DELETING REFERENCED MEDIA

Do not hard-delete an image/document that is referenced by published content without warning.

---

# 134. SEARCH ANALYTICS

Optionally log anonymized/aggregated search terms to identify products customers cannot find.

Do not log personal RFQ content as search analytics.

---

# 135. ZERO-RESULT SEARCH

Provide:

- manual product-code enquiry;
- RFQ entry;
- contact option.

---

# 136. CONTENT QUALITY

Public copy must use client-approved content from the source brief.

Do not rewrite technical descriptions in ways that change meaning unless explicitly requested.

---

# 137. NO HALLUCINATED BUSINESS DATA

Implementation agents must never invent:

- product models;
- stock status;
- warranty;
- brand authorization;
- delivery times;
- certifications;
- service coverage;
- project completion claims.

Use placeholder/dev content clearly marked in development only.

---

# 138. SOURCE OF TRUTH RULE

When implementing business content:

1. Read the attached Albayan brief.
2. Use exact verified facts.
3. Mark proposed/unverified content as unpublished/admin-only.
4. Never silently convert internal designer notes into public copy.

---

# 139. ORIGINAL BRIEF INTERNAL NOTES

The original document contains designer/editorial instructions.

These must **not** automatically appear on the live website.

Implementation agents must distinguish:

```text
customer-facing copy
vs
internal implementation/editorial note
```

---

# 140. PUBLIC VS INTERNAL FIELDS

Database may contain internal fields:

```text
verification_status
internal_notes
supplier_notes
authorization_notes
```

These must never be returned through public DTOs unless explicitly intended.

---

# 141. CONTENT APPROVAL FLAGS

For sensitive claims, consider:

```text
verification_status:
PENDING
VERIFIED
REJECTED
```

or equivalent.

Only verified claims should be publishable.

---

# 142. PROJECT IMPLEMENTATION PHASES

Recommended sequence:

## Phase 0 — Discovery

- Read source brief fully.
- Extract requirements.
- Build domain map.
- Identify ambiguous business facts.
- Produce data/content inventory.
- Confirm architecture.

## Phase 1 — Monorepo foundation

- pnpm workspace.
- Turborepo.
- shared configs.
- CI.
- environment validation.
- basic apps.
- DB package.

## Phase 2 — Backend foundation

- Nest/Fastify.
- logging.
- health.
- DB connection.
- migrations.
- OpenAPI.
- auth.
- RBAC.
- audit.

## Phase 3 — Catalogue domain

- brands.
- categories.
- products.
- variants.
- media/documents.
- public read APIs.
- admin CRUD.

## Phase 4 — Public website

- design system.
- navigation.
- home.
- catalogue.
- brands.
- product detail.
- furniture.
- projects.
- i18n.
- SEO.

## Phase 5 — RFQ

- quote list.
- RFQ form.
- attachments.
- idempotency.
- transactional persistence.
- reference numbers.
- sales notifications.

## Phase 6 — Admin RFQ operations

- list.
- detail.
- status.
- attachments.
- history.
- filters.

## Phase 7 — Content/CMS

- editable homepage.
- about.
- site settings.
- SEO.
- translations.

## Phase 8 — Hardening

- tests.
- race tests.
- security.
- rate limits.
- performance.
- accessibility.
- RTL QA.

## Phase 9 — Deployment

- production environments.
- migrations.
- initial content.
- DNS/domain.
- monitoring.
- backups.

---

# 143. IMPLEMENTATION AGENT RULES

Claude/AI agent must follow these rules.

## 143.1 Read before coding

Before implementing:

- inspect the existing repository completely enough to understand architecture;
- read the attached Albayan brief;
- read this specification;
- inspect relevant current code;
- do not assume missing modules.

## 143.2 Do not rely on docs alone

If working inside an existing codebase, inspect actual source code.

Documentation can be stale.

## 143.3 Do not rewrite unrelated code

Make scoped changes.

Avoid broad refactors unrelated to the requested task.

## 143.4 Preserve backwards compatibility

Especially for:

- DB migrations;
- API contracts;
- existing data;
- deployment.

## 143.5 Never bypass failing tests by deleting them

Fix the cause.

## 143.6 Never weaken TypeScript to silence errors

Do not replace types with `any`.

## 143.7 Never remove validation/security because it blocks a shortcut

Correct the implementation instead.

## 143.8 No hidden destructive commands

Do not reset/delete databases or files without explicit intent.

## 143.9 Keep commits logically scoped

Each major feature should be reviewable.

## 143.10 Verify after every meaningful implementation

Run:

```text
lint
typecheck
tests
build
migration checks
```

as relevant.

---

# 144. CODE QUALITY RULES

- Names must describe intent.
- Avoid duplicate logic.
- Avoid premature abstraction.
- Keep domain rules centralized.
- Keep controllers thin.
- Keep React components reasonably small.
- Avoid global mutable state.
- Keep DB transactions explicit.
- Keep errors typed.
- Keep side effects visible.

---

# 145. COMMENTS

Comments should explain **why**, not restate obvious code.

Avoid stale large comment blocks.

---

# 146. TODO RULE

Do not leave vague TODOs such as:

```text
TODO fix later
```

If a task cannot be completed, document:

- exact limitation;
- expected behavior;
- issue reference.

---

# 147. GENERATED CODE

Generated code must:

- be placed in a clear folder;
- not be manually modified;
- be regenerated deterministically.

---

# 148. API CHANGE RULE

When backend API changes:

1. update source DTO/schema;
2. regenerate OpenAPI;
3. regenerate Orval;
4. update frontend use;
5. run typecheck/tests.

Never manually patch generated client to match backend.

---

# 149. MIGRATION CHANGE RULE

When schema changes:

1. update Drizzle schema;
2. generate/review migration;
3. test migration on clean DB;
4. test migration on representative existing data;
5. update code;
6. run integration tests.

---

# 150. DATA-INTEGRITY-FIRST RULE

If there is a tradeoff between:

```text
fast UI implementation
```

and:

```text
correct persisted business data
```

choose correctness.

---

# 151. SECURITY-FIRST RULE

If a shortcut weakens:

- auth;
- authorization;
- upload privacy;
- RFQ privacy;
- secrets;
- data integrity;

do not take it.

---

# 152. DEPENDENCY RULES

Avoid adding packages for trivial functionality.

Before adding dependency:

- verify maintenance;
- verify compatibility;
- verify license;
- verify real need.

---

# 153. PACKAGE VERSIONING

Use workspace protocol for internal packages.

Pin/lock versions consistently.

---

# 154. PUBLIC API TYPES

Do not leak database implementation types to frontend.

Use API DTOs/contracts.

---

# 155. DATABASE IDs

Use UUID/ULID or another safe ID strategy.

Do not expose predictable sequential IDs for sensitive public resources if that creates enumeration risk.

RFQ public reference should be separate from DB primary key.

---

# 156. PRIVATE RESOURCE ACCESS

A public RFQ reference number must not automatically grant access to full RFQ details.

Do not implement:

```text
GET /rfq/AB-RFQ-2026-000123
```

returning private customer data without authentication/secure token.

---

# 157. FORM AUTOSAVE

Not required by default.

For long furniture RFQs, local draft state may be used if helpful.

Do not persist sensitive form data indefinitely in localStorage without need.

---

# 158. LOCAL STORAGE

Use sparingly.

Good:

- non-sensitive quote basket.

Avoid:

- JWT refresh tokens.
- sensitive RFQ attachments/content.
- passwords.

---

# 159. CSRF

If using cookie-based authenticated admin sessions, implement an appropriate CSRF strategy for mutation endpoints.

SameSite alone should not be treated as the only consideration.

---

# 160. CORS

Production API CORS should allow only approved origins.

Do not use unrestricted:

```text
Access-Control-Allow-Origin: *
```

for authenticated APIs.

---

# 161. REQUEST SIZE

Set explicit body limits.

Uploads should not flow through huge JSON/base64 payloads.

---

# 162. SERIALIZATION OF DECIMAL/NUMERIC

If exact numeric values exist, define API serialization clearly.

Do not rely on JS floating-point assumptions for exact commercial values.

---

# 163. PRODUCT SEARCH NORMALIZATION

Normalize search carefully:

- case;
- spaces;
- common punctuation;
- product codes.

Do not alter meaningful scientific model codes.

---

# 164. ARABIC SEARCH

If Arabic search is needed, account for normalization and script behavior.

Do not apply English stemming blindly.

---

# 165. TELEPHONE / WHATSAPP

Store phone in normalized international format.

Display localized formatting if desired.

Generate WhatsApp deep link from normalized number.

---

# 166. EMAIL

Normalize email case where appropriate.

Do not silently modify invalid customer emails.

---

# 167. CITY

City can initially be free text if business requires flexibility.

Do not overbuild location master data without need.

---

# 168. MAP

Map pin should be configurable and approved.

Do not invent coordinates.

---

# 169. BUSINESS HOURS

If shown, store/edit in settings.

Consider time zone:

```text
Asia/Riyadh
```

for business display unless client says otherwise.

---

# 170. TIME ZONES

System timestamps UTC.

Business-facing Saudi date/time can render in Asia/Riyadh.

Admin user's local display can be considered later.

---

# 171. LOCALE FORMATTING

Use locale-aware:

- dates;
- numbers;
- direction.

Keep technical numbers/codes stable.

---

# 172. SEO CONTENT EDITING

Admin should support:

```text
seo_title
seo_description
canonical override if necessary
og image
```

with localized variants.

Provide safe defaults derived from page content when fields are empty.

---

# 173. SITEMAP

Generate sitemap from published content.

Include localized routes.

Exclude drafts/admin/private URLs.

---

# 174. ROBOTS

Configure different robots behavior for:

- production;
- preview/staging.

Staging should generally be noindex.

---

# 175. STAGING ENVIRONMENT

Maintain a staging/pre-production environment.

Use separate:

- DB;
- storage bucket/prefix;
- API secrets.

Never point staging writes at production DB.

---

# 176. PRODUCTION DATA SAFETY

Never run development seeds against production automatically.

Never `drop schema` in deployment scripts.

---

# 177. DEPLOY MIGRATIONS

Use a controlled migration step before/with API deployment.

Avoid two incompatible application versions writing incompatible schemas simultaneously.

Use backward-compatible migration patterns.

---

# 178. ZERO-DOWNTIME GUIDANCE

For risky DB changes:

1. add new nullable/defaulted field;
2. deploy code writing both;
3. backfill;
4. switch reads;
5. remove old field later.

---

# 179. BACKEND TIMEOUTS

Set sane outbound request timeouts for:

- email provider;
- R2/S3;
- any external service.

No indefinite waits.

---

# 180. RETRIES

Retry only safe/idempotent external operations.

Avoid duplicate emails or duplicate data from naive retries.

---

# 181. OUTBOX OPTION

If notification reliability becomes important, use a transactional outbox.

Do not introduce a message broker unless necessary.

An outbox table + worker/cron is enough initially.

---

# 182. JOBS

Possible async jobs later:

- email;
- image optimization;
- export;
- search indexing.

Keep synchronous MVP where safe, but isolate external side effects.

---

# 183. CRON

If scheduled cleanup is needed:

- expired idempotency records;
- stale upload intents;
- revoked/expired sessions;

implement explicit scheduled jobs.

---

# 184. UPLOAD CLEANUP

Unfinalized uploads should expire and be cleaned.

Do not leave unlimited abandoned objects.

---

# 185. FILE CHECKSUM

Use checksum where useful for integrity/deduplication.

Do not deduplicate private customer files across users in a way that leaks existence.

---

# 186. ADMIN SEARCH

Admin should support search across:

- RFQ reference;
- customer name;
- phone;
- email;
- product code;
- product name.

Protect sensitive fields and access.

---

# 187. ADMIN FILTERS

RFQs:

- type;
- status;
- date range;
- city;
- assigned staff later if needed.

Products:

- status;
- brand;
- category;
- featured;
- missing translation;
- missing media.

---

# 188. ASSIGNMENT

RFQ assignment to sales staff is optional unless required.

Schema can allow later extension.

Do not overbuild team workflow now.

---

# 189. NOTES

Admin internal notes must never appear publicly.

If adding notes, differentiate:

```text
internal_note
customer_visible_note
```

only if customer-visible messaging is actually implemented.

---

# 190. EMAIL TEMPLATES

Use localized/configurable templates.

Do not hardcode large HTML strings inside controllers.

---

# 191. BRAND LOGOS

Use client-approved logo files.

Preserve aspect ratio.

Do not stretch logos to equal dimensions.

---

# 192. PRODUCT IMAGE FALLBACK

Use a neutral branded placeholder when no approved image exists.

Do not show unrelated stock imagery.

---

# 193. PROJECT IMAGE PRIVACY

Only publish customer/project photos with permission.

Keep private photos in restricted storage until approved.

---

# 194. CATEGORY EMPTY VISIBILITY

The brief indicates hiding empty categories in some contexts.

Implement visibility so public navigation does not lead to dead empty pages unless intentionally shown.

---

# 195. DRAFT PRODUCTS

Draft products should be visible in admin but absent from public APIs/search/sitemap.

---

# 196. BRAND FILTER BEHAVIOR

Brand page should filter catalogue to verified associated products.

Do not clone product records per brand/category.

Use many-to-many category links where needed.

---

# 197. ONE PRODUCT PAGE

If one product appears in multiple categories, it must still have one canonical product record/page.

This avoids duplicate content and inconsistent data.

---

# 198. CATEGORY LINKING

A product can be linked to multiple relevant categories.

Do not duplicate rows to simulate category membership.

---

# 199. PRODUCT CODE SEARCH

Search should prioritize exact/near-exact catalogue/product code matches.

---

# 200. RFQ MANUAL ITEM

If customer cannot find product:

- allow manual item code/name/spec;
- capture attachment;
- keep this as RFQ item without requiring admin to create product first.

---

# 201. ADMIN CONVERT MANUAL ITEM

Optional future feature:

Admin can convert a manual RFQ item into a catalogue product.

Not required for MVP.

---

# 202. BUSINESS MODEL PROTECTION

Do not add price fields to public cards merely because typical e-commerce templates expect them.

The absence of public prices is intentional.

---

# 203. CTA LANGUAGE

Prefer:

```text
Request a Quote
Add to Quote
Send Your List
Plan Your Space
Request a Classroom Layout Quote
Ask for a Similar Project
```

following approved source copy.

Avoid:

```text
Buy
Checkout
Order Now
```

unless business policy changes.

---

# 204. RESPONSIBILITY BOUNDARIES

The website collects requirements.

It should not imply that every requested service/product is automatically available.

Use wording consistent with quotation/review.

---

# 205. SERVICE ENQUIRY

Service availability may depend on equipment model/manufacturer.

Capture details first; confirm manually.

---

# 206. SITE CONTENT SOURCE

The source brief includes draft copy.

Use that copy as the initial content unless client provides newer approved text.

Do not replace it with generic AI marketing language.

---

# 207. PHOTOGRAPHY DIRECTION

Public design should combine:

- laboratory equipment/product imagery;
- real furniture/project imagery;

to give equal visibility to both business lines.

---

# 208. HOMEPAGE HERO

Hero should clearly communicate the combined proposition.

Avoid a hero that makes Albayan appear only as:

- a lab supplier; or
- a furniture company.

Both must be represented.

---

# 209. NAVIGATION PRIORITY

Keep `Request a Quote` visible in header.

Search should be easy to access around catalogue experience.

WhatsApp should remain visible on mobile without blocking primary actions.

---

# 210. FOOTER

Footer should include approved:

- company name;
- address;
- phone;
- WhatsApp;
- email;
- website/domain;
- key navigation;
- legal/privacy links if available.

---

# 211. CONTACT LINKS

Use proper:

```text
tel:
mailto:
https://wa.me/
```

links generated from approved values.

---

# 212. FORM ACCESSIBILITY

On validation error:

- focus first invalid field;
- associate message via ARIA;
- keep user-entered data.

---

# 213. KEYBOARD UX

Quote builder and admin forms must be keyboard usable.

---

# 214. MODALS

Do not trap users in nested modals.

Use full page for complex admin CRUD when appropriate.

---

# 215. ADMIN EDIT PAGE

Complex product/project editing should use dedicated pages rather than oversized modal forms.

---

# 216. TABLE ACTIONS

Keep destructive actions separated and confirmed.

Avoid tiny icon-only actions without accessible labels.

---

# 217. NOTIFICATIONS / TOASTS

Use concise toasts for success.

Use inline errors for actionable failures.

Do not display every API response as a toast.

---

# 218. UNSAVED CHANGES

Warn before leaving an edited admin form with unsaved changes.

---

# 219. FORM DIRTY STATE

React Hook Form dirty state should be used intentionally.

---

# 220. MUTATION INVALIDATION

After admin mutation, invalidate only relevant TanStack Query keys.

Do not blindly clear all cache.

---

# 221. QUERY KEYS

Centralize query-key factories if needed.

Keep keys stable and typed.

---

# 222. OPTIMISTIC UI

Use optimistic updates only where rollback is safe and UX benefit is real.

Do not optimistically mark RFQ submission successful before server commit.

---

# 223. SERVER COMPONENT BOUNDARIES

Public Next.js:

- keep static/content-heavy components as Server Components;
- move only interactive pieces to client;
- avoid `"use client"` at top of broad page trees.

---

# 224. HYDRATION

Do not duplicate data fetching unnecessarily between server and client.

Use hydration/dehydration intentionally if needed.

---

# 225. AUTH IN ADMIN NEXT.JS

Admin route middleware/layout can check session presence for UX, but API remains ultimate authority.

---

# 226. CSP

Consider Content Security Policy suitable for:

- app scripts;
- R2/CDN images;
- analytics;
- WhatsApp links.

Avoid unsafe-inline where practical.

---

# 227. THIRD-PARTY SCRIPTS

Minimize.

Every external script affects:

- security;
- performance;
- privacy.

---

# 228. ERROR BOUNDARIES

Use Next.js error boundaries for major sections.

Provide recovery/retry.

---

# 229. NOT FOUND

Implement branded 404 pages in both locales.

---

# 230. MAINTENANCE

Provide a maintainable README with:

- setup;
- architecture;
- commands;
- env;
- migrations;
- OpenAPI generation;
- Orval;
- tests;
- deployment.

---

# 231. DEVELOPER COMMANDS

Recommended root scripts:

```text
pnpm dev
pnpm build
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
pnpm db:generate
pnpm db:migrate
pnpm db:studio
pnpm api:openapi
pnpm api:generate
```

Exact command names can differ, but root orchestration should be clear.

---

# 232. LOCAL DEVELOPMENT

Use local PostgreSQL or a safe development Neon branch.

Never require developers to use production DB.

R2 can use development bucket/prefix.

---

# 233. DOCKER

Provide Dockerfile for API production deployment.

Optional local compose for PostgreSQL can be provided.

Do not containerize Next apps unnecessarily if Vercel deployment is chosen.

---

# 234. FASTIFY

Use Nest Fastify adapter correctly.

Do not install Express-specific middleware that is incompatible without checking Fastify equivalents.

---

# 235. VALIDATION PIPE

Configure validation globally and consistently.

Reject unexpected dangerous fields.

Use whitelist/strip/reject policy consciously.

---

# 236. MASS ASSIGNMENT

Never pass raw request body directly into DB update.

Map allowed fields explicitly.

---

# 237. ADMIN PATCH

PATCH endpoints should allow only authorized editable fields.

Do not allow client to set:

```text
created_at
reference_number
system role fields
```

unless specifically controlled.

---

# 238. DB CONNECTIONS

Configure pool size appropriate to hosting.

Serverless/managed environments must avoid exhausting PostgreSQL connections.

---

# 239. NEON

If Neon is used:

- use pooled connection string for app;
- direct connection for migrations if needed;
- keep environment separation.

---

# 240. R2

If R2 is used:

- separate public and private object prefixes/buckets if useful;
- configure CORS for upload origins;
- use signed URLs for private content.

---

# 241. EMAIL DELIVERY

Use verified sender domain.

Do not send from arbitrary `From` addresses based on customer input.

Use `Reply-To` carefully if needed.

---

# 242. SPAM PREVENTION

Public form notification email should clearly include RFQ reference.

Avoid attachments in email if large; link securely to admin instead.

---

# 243. INTERNAL RFQ VIEW

Admin RFQ detail should group:

```text
Customer
Request Type
Items / Project Requirements
Attachments
Notes
Status
History
Metadata
```

---

# 244. CUSTOMER COMMUNICATION

The current scope does not require a customer portal.

Do not build one unless requested.

---

# 245. ADMIN USER MANAGEMENT

Admin can manage internal users/roles if required.

At minimum initial super-admin can be seeded securely.

---

# 246. FIRST ADMIN

Do not hardcode default password.

Use environment/one-time setup flow.

---

# 247. RESET PASSWORD

If implemented:

- use short-lived single-use token;
- hash token in DB;
- expire it;
- revoke sessions after reset where appropriate.

---

# 248. MFA

Not mandatory for MVP but architecture should not prevent adding it later.

---

# 249. SESSION AUDIT

Track important session events:

- login;
- logout;
- refresh reuse detection;
- password reset.

Do not log token values.

---

# 250. TEST DATA

Use factories/fixtures.

Do not reuse production customer data in tests.

---

# 251. PII IN LOGS

Redact:

- email where unnecessary;
- phone;
- attachment names if sensitive;
- tokens.

---

# 252. ERROR REPORTING

If using Sentry or similar:

- scrub PII;
- scrub auth headers;
- scrub cookies.

---

# 253. API THROTTLING

Separate rate limits:

- public search;
- RFQ submit;
- login;
- file authorization.

Login and RFQ submit should be stricter.

---

# 254. BOT TRAFFIC

Do not block search engines from public catalogue unintentionally.

Rate limiting must distinguish normal crawlers where possible.

---

# 255. PREVIEW DEPLOYMENTS

Vercel preview deployments must not connect to production DB by default.

---

# 256. BRANCHING

Use feature branches and pull requests where team workflow permits.

Protect main/production branch.

---

# 257. CODE REVIEW

Review checklist:

- business requirement met;
- security;
- authz;
- race conditions;
- transaction boundaries;
- type safety;
- i18n;
- tests;
- backward compatibility;
- no unrelated changes.

---

# 258. COMMIT MESSAGES

Use clear commits, e.g.:

```text
feat(rfq): add idempotent product quotation submission
feat(admin): add product publishing workflow
fix(api): prevent duplicate RFQ reference generation
```

---

# 259. DOCUMENTATION

Document architectural decisions that are non-obvious.

Use ADRs for major choices if helpful:

```text
ADR-001 Drizzle over Prisma
ADR-002 OpenAPI + Orval contract generation
ADR-003 Separate web/admin Next.js apps
ADR-004 R2 private RFQ attachments
```

---

# 260. ACCEPTANCE CRITERIA — PUBLIC WEB

The public website is not complete until:

- English pages function.
- Arabic architecture exists and approved Arabic content can render.
- RTL works.
- navigation works.
- catalogue is data-driven.
- brands are data-driven.
- categories are data-driven.
- product pages work.
- search works.
- quote list works.
- RFQ submission works.
- file upload works.
- furniture enquiry works.
- service enquiry works.
- WhatsApp works.
- responsive design works.
- SEO metadata exists.
- accessibility basics pass.
- no public pricing is shown unless approved.

---

# 261. ACCEPTANCE CRITERIA — ADMIN

Admin is not complete until authorized users can:

- sign in securely;
- manage products;
- manage variants;
- manage brands;
- manage categories;
- manage projects;
- manage media;
- manage content/settings;
- view RFQs;
- view RFQ attachments;
- update RFQ status;
- see status history;
- manage translations/content;
- manage SEO data;
- receive conflict feedback;
- avoid accidental stale overwrites.

---

# 262. ACCEPTANCE CRITERIA — BACKEND

Backend is not complete until:

- OpenAPI generated;
- auth secure;
- RBAC enforced;
- DB migrations exist;
- transactions implemented;
- idempotency implemented;
- reference generation race-safe;
- pagination implemented;
- upload authorization secure;
- private attachments protected;
- structured errors exist;
- rate limits exist;
- tests cover critical business flows.

---

# 263. ACCEPTANCE CRITERIA — DATA INTEGRITY

Must prove:

- duplicate idempotent RFQ does not duplicate record;
- two simultaneous RFQ submissions do not share reference;
- concurrent product edits do not silently overwrite;
- invalid FK relationships cannot persist;
- archived products do not break old RFQs;
- failed RFQ transaction leaves no partial business data.

---

# 264. ACCEPTANCE CRITERIA — DEPLOYMENT

Production launch requires:

- production env validation;
- DB migrated;
- backups enabled;
- R2 configured;
- email configured;
- domain configured;
- HTTPS;
- CORS restricted;
- robots/sitemap correct;
- admin noindex;
- health checks working;
- error monitoring/logging;
- end-to-end RFQ test;
- mobile RFQ test;
- desktop RFQ test;
- WhatsApp/call/email links tested.

---

# 265. FINAL END-TO-END TEST REQUIRED BY BUSINESS BRIEF

Perform a mixed quotation test containing:

- catalogue products;
- spreadsheet upload;
- furniture/room image;
- customer details;
- mobile submission;
- desktop submission.

Verify:

- server validation;
- correct persistence;
- attachment accessibility;
- notification to sales;
- reference number;
- retry/error recovery;
- WhatsApp;
- call link;
- admin visibility.

---

# 266. DELIVERY EXPECTATION FOR CLAUDE / IMPLEMENTATION AGENT

When asked to implement this project, do not return only a high-level scaffold.

The expected result is a **working production-oriented codebase**.

Work through the project systematically.

For each implementation batch:

1. inspect relevant code;
2. implement;
3. migrate if needed;
4. generate OpenAPI;
5. regenerate Orval;
6. typecheck;
7. test;
8. build;
9. report exact files/features changed;
10. report any remaining gaps honestly.

Do not claim completion when core flows are still placeholders.

---

# 267. STRICT RULES SUMMARY

The following are mandatory:

```text
Turborepo monorepo
pnpm
Next.js public web
Next.js CSR-first admin
NestJS + Fastify API
PostgreSQL
Drizzle
OpenAPI
Orval
TanStack Query
Zustand only for client state
React Hook Form
Zod
shared UI package
English + Arabic/RTL architecture
custom admin/CMS
RFQ-first commercial model
no checkout/payment by default
R2/S3-style file storage
JWT with asymmetric signing + kid
refresh rotation
RBAC
pagination
transactions
strict atomicity
race-condition protection
optimistic concurrency
idempotency
audit logs
secure uploads
SEO
accessibility
tests
CI
production-safe migrations
```

---

# 268. FINAL ARCHITECTURE SUMMARY

```text
                          ┌──────────────────────────┐
                          │     Public Visitor       │
                          └────────────┬─────────────┘
                                       │
                                       ▼
                          ┌──────────────────────────┐
                          │   apps/web — Next.js     │
                          │ SSR / ISR / RSC + Client │
                          └────────────┬─────────────┘
                                       │
                             Orval API Client
                                       │
                                       ▼
┌────────────────────┐      ┌──────────────────────────┐
│ Admin User         │─────▶│ apps/admin — Next.js    │
└────────────────────┘      │ CSR-first Admin/CMS      │
                            └────────────┬─────────────┘
                                         │
                                Orval API Client
                                         │
                                         ▼
                            ┌──────────────────────────┐
                            │ apps/api                │
                            │ NestJS + Fastify        │
                            │ REST + OpenAPI          │
                            │ Auth / RBAC / Domain    │
                            └───────┬─────────┬────────┘
                                    │         │
                     Drizzle        │         │ Files/Notifications
                                    │         │
                                    ▼         ▼
                           ┌──────────────┐   ┌───────────────┐
                           │ PostgreSQL   │   │ Cloudflare R2 │
                           │ Neon         │   │ + Email       │
                           └──────────────┘   └───────────────┘
```

---

# 269. BUSINESS REMINDER

The end product must feel like a modern commercial scientific-supply and project-solutions website, but its conversion model is:

```text
DISCOVERY → REQUIREMENT CAPTURE → RFQ → SALES FOLLOW-UP
```

not:

```text
DISCOVERY → CART → PAYMENT → ORDER
```

The engineering architecture must support growth without turning the MVP into unnecessary enterprise complexity.

---

# 270. FINAL INSTRUCTION TO IMPLEMENTATION AGENT

Before writing production code:

> Read the attached **Albayan Website Brief** completely and carefully.
>
> Use it for exact business content, page structure, categories, brands, furniture scope, customer journeys, contact details, color palette, and launch requirements.
>
> Use this file for the engineering architecture and strict implementation rules.
>
> Do not skip sections.
>
> Do not invent unsupported business functionality.
>
> Do not downgrade security, atomicity, concurrency safety, validation, typing, or test coverage for speed.
>
> Build the system as a maintainable production application, not a visual demo.
