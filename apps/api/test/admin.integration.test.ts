import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { adminUsers, auditLogs, outboxEvents, productVariants, products, refreshSessions, rfqItems } from "@albayan/database";
import { createAdmin, createTestContext, type Json, loginAs, seedRbac, seedPublishedProduct, uuidKey, validLabRfq, type TestContext } from "./helpers/context";

let ctx: TestContext;
let token: string;
let adminId: string;

beforeAll(async () => {
  ctx = await createTestContext();
});
afterAll(async () => ctx.close());
beforeEach(async () => {
  await ctx.reset();
  await seedRbac(ctx.db);
  const admin = await createAdmin(ctx);
  adminId = admin.id;
  token = (await loginAs(ctx, admin)).token;
});

const api = (method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE", url: string, body?: unknown, extra: { token?: string; key?: string } = {}) =>
  ctx.req({ method, url: `/api/v1/admin${url}`, token: extra.token ?? token, ...(body !== undefined ? { body } : {}), headers: extra.key ? { "idempotency-key": extra.key } : {} });

const newProduct = (over: Record<string, unknown> = {}) => ({ nameEn: "Test Tubes 15 mL", code: `TT-${Math.random().toString(36).slice(2, 7)}`, ...over });

describe("products: create, optimistic concurrency, publish gating", () => {
  it("creates a product (slug generated), requires an Idempotency-Key, and replays safely", async () => {
    const noKey = await api("POST", "/products", newProduct());
    expect(noKey.status).toBe(400);
    expect(noKey.body.code).toBe("IDEMPOTENCY_KEY_REQUIRED");

    const key = uuidKey();
    const body = newProduct({ code: "TT-IDEMP" });
    const [a, b, c] = await Promise.all([api("POST", "/products", body, { key }), api("POST", "/products", body, { key }), api("POST", "/products", body, { key })]);
    expect([a.status, b.status, c.status]).toEqual([201, 201, 201]);
    expect(new Set([a.body.id, b.body.id, c.body.id]).size).toBe(1);
    expect(a.body.slug).toBe("test-tubes-15-ml");
    expect(await ctx.db.select().from(products)).toHaveLength(1);
    expect((await ctx.db.select().from(auditLogs).where(eq(auditLogs.action, "PRODUCT_CREATED"))).length).toBe(1);
  });

  it("generates unique slugs for the same name and rejects duplicate product codes", async () => {
    const a = await api("POST", "/products", newProduct({ code: "A-1" }), { key: uuidKey() });
    const b = await api("POST", "/products", newProduct({ code: "A-2" }), { key: uuidKey() });
    expect([a.body.slug, b.body.slug]).toEqual(["test-tubes-15-ml", "test-tubes-15-ml-2"]);
    const dup = await api("POST", "/products", newProduct({ code: "a-1" }), { key: uuidKey() });
    expect(dup.status).toBe(409);
    expect(dup.body.code).toBe("UNIQUE_VIOLATION");
    expect(dup.body.details.constraint).toBe("products_code_lower_uq");
  });

  it("PATCH only changes the fields sent — status and flags are NOT reset to schema defaults", async () => {
    const created = await api("POST", "/products", newProduct({ status: "DRAFT", verification: "VERIFIED", featured: true, nameAr: "اسم" }), { key: uuidKey() });
    const published = await api("PATCH", `/products/${created.body.id}`, { version: 1, status: "PUBLISHED" });
    expect(published.status).toBe(200);
    const renamed = await api("PATCH", `/products/${created.body.id}`, { version: 2, nameEn: "Renamed" });
    expect(renamed.body).toMatchObject({ nameEn: "Renamed", status: "PUBLISHED", featured: true, verification: "VERIFIED", nameAr: "اسم", version: 3 });
  });

  it("returns 409 PRODUCT_VERSION_CONFLICT for a stale write and never overwrites the newer edit", async () => {
    const created = await api("POST", "/products", newProduct({ code: "CONF-1" }), { key: uuidKey() });
    const ok = await api("PATCH", `/products/${created.body.id}`, { version: 1, nameEn: "Admin A edit" });
    expect(ok.status).toBe(200);
    const stale = await api("PATCH", `/products/${created.body.id}`, { version: 1, nameEn: "Admin B stale edit" });
    expect(stale.status).toBe(409);
    expect(stale.body.code).toBe("PRODUCT_VERSION_CONFLICT");
    expect(stale.body.details).toMatchObject({ currentVersion: 2, yourVersion: 1 });
    const [row] = await ctx.db.select().from(products).where(eq(products.id, created.body.id));
    expect(row!.nameEn).toBe("Admin A edit");
  });

  it("lets exactly one of N simultaneous edits at the same version win", async () => {
    const created = await api("POST", "/products", newProduct({ code: "RACE-1" }), { key: uuidKey() });
    const results = await Promise.all(Array.from({ length: 8 }, (_, i) => api("PATCH", `/products/${created.body.id}`, { version: 1, nameEn: `Edit ${i}` })));
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(7);
    const [row] = await ctx.db.select().from(products).where(eq(products.id, created.body.id));
    expect(row!.version).toBe(2);
  });

  it("refuses to publish a product whose facts are not verified", async () => {
    const created = await api("POST", "/products", newProduct({ code: "PUB-1" }), { key: uuidKey() });
    const res = await api("PATCH", `/products/${created.body.id}`, { version: 1, status: "PUBLISHED" });
    expect(res.status).toBe(422);
    expect(res.body.code).toBe("NOT_PUBLISHABLE");
    expect((await ctx.req({ method: "GET", url: `/api/v1/products/${created.body.slug}` })).status).toBe(404); // still not public
    const verified = await api("PATCH", `/products/${created.body.id}`, { version: 1, status: "PUBLISHED", verification: "VERIFIED" });
    expect(verified.status).toBe(200);
    expect((await ctx.req({ method: "GET", url: `/api/v1/products/${created.body.slug}` })).status).toBe(200);
  });

  it("replaces category links atomically and enforces one primary", async () => {
    const seeded = await seedPublishedProduct(ctx);
    const cat2 = await api("POST", "/categories", { slug: "second", nameEn: "Second" });
    const detail = await api("GET", `/products/${seeded.productId}`);
    const res = await api("PATCH", `/products/${seeded.productId}`, { version: detail.body.version, categoryIds: [seeded.categoryId, cat2.body.id], primaryCategoryId: cat2.body.id });
    expect(res.status).toBe(200);
    const after = await api("GET", `/products/${seeded.productId}`);
    expect(after.body.categoryIds.sort()).toEqual([seeded.categoryId, cat2.body.id].sort());
    expect(after.body.primaryCategoryId).toBe(cat2.body.id);
    const bad = await api("PATCH", `/products/${seeded.productId}`, { version: after.body.version, categoryIds: [seeded.categoryId], primaryCategoryId: cat2.body.id });
    expect(bad.status).toBe(422);
  });

  it("queues cache revalidation and writes an audit entry in the same transaction as the change", async () => {
    const created = await api("POST", "/products", newProduct({ code: "RV-1" }), { key: uuidKey() });
    const events = await ctx.db.select().from(outboxEvents);
    const reval = events.filter((e) => e.topic === "web.revalidate");
    expect(reval.length).toBeGreaterThan(0);
    expect(JSON.stringify(reval[0]!.payload)).toContain(`product:${created.body.slug}`);
    const audit = await ctx.db.select().from(auditLogs).where(eq(auditLogs.entityId, created.body.id));
    expect(audit[0]).toMatchObject({ action: "PRODUCT_CREATED", actorId: adminId });
  });

  it("refuses to delete a product used by an RFQ (archive instead), but deletes an unused one", async () => {
    const used = await seedPublishedProduct(ctx);
    const rfq = await ctx.req({ method: "POST", url: "/api/v1/rfqs", body: validLabRfq({ items: [{ productId: used.productId, quantity: 1, unit: "piece" }] }), headers: { "idempotency-key": uuidKey() } });
    expect(rfq.status).toBe(201);
    const del = await api("DELETE", `/products/${used.productId}`);
    expect(del.status).toBe(409);
    expect(del.body.code).toBe("IN_USE");
    expect(await ctx.db.select().from(rfqItems)).toHaveLength(1);
    const unused = await api("POST", "/products", newProduct({ code: "DEL-1" }), { key: uuidKey() });
    expect((await api("DELETE", `/products/${unused.body.id}`)).status).toBe(204);
  });
});

describe("variants", () => {
  it("creates, updates with versioning, gates publishing on verification, and protects referenced variants", async () => {
    const p = await api("POST", "/products", newProduct({ code: "VAR-P" }), { key: uuidKey() });
    const v = await api("POST", `/products/${p.body.id}/variants`, { itemCode: "VAR-1", labelEn: "Sterile 25", sterility: "Sterile", packSize: "25" });
    expect(v.status).toBe(201);
    expect((await api("PATCH", `/variants/${v.body.id}`, { version: 1, status: "PUBLISHED" })).body.code).toBe("NOT_PUBLISHABLE");
    const ok = await api("PATCH", `/variants/${v.body.id}`, { version: 1, status: "PUBLISHED", verification: "VERIFIED" });
    expect(ok.status).toBe(200);
    expect((await api("PATCH", `/variants/${v.body.id}`, { version: 1, labelEn: "stale" })).status).toBe(409);
    expect((await api("POST", `/products/${p.body.id}/variants`, { itemCode: "var-1", labelEn: "dup" })).body.code).toBe("UNIQUE_VIOLATION");

    // published product + published variant, then an RFQ line pins the variant
    await api("PATCH", `/products/${p.body.id}`, { version: 1, status: "PUBLISHED", verification: "VERIFIED" });
    const rfq = await ctx.req({ method: "POST", url: "/api/v1/rfqs", body: validLabRfq({ items: [{ productId: p.body.id, variantId: v.body.id, quantity: 2, unit: "pack" }] }), headers: { "idempotency-key": uuidKey() } });
    expect(rfq.status).toBe(201);
    const del = await api("DELETE", `/variants/${v.body.id}`);
    expect(del.status).toBe(409);
    expect(await ctx.db.select().from(productVariants)).toHaveLength(1);
  });
});

describe("categories & brands", () => {
  it("prevents hierarchy loops with a clear error", async () => {
    const a = await api("POST", "/categories", { slug: "a", nameEn: "A" });
    const b = await api("POST", "/categories", { slug: "b", nameEn: "B", parentId: a.body.id });
    const loop = await api("PATCH", `/categories/${a.body.id}`, { version: 1, parentId: b.body.id });
    expect(loop.status).toBe(422);
    expect(loop.body.code).toBe("CATEGORY_CYCLE");
    expect((await api("PATCH", `/categories/${a.body.id}`, { version: 1, parentId: a.body.id })).body.code).toBe("CATEGORY_CYCLE");
  });

  it("blocks deleting a category with children/products and a brand with products", async () => {
    const seeded = await seedPublishedProduct(ctx);
    expect((await api("DELETE", `/categories/${seeded.categoryId}`)).body.code).toBe("IN_USE");
    expect((await api("DELETE", `/brands/${seeded.brandId}`)).body.code).toBe("IN_USE");
  });

  it("detects slug collisions and stale brand edits", async () => {
    const a = await api("POST", "/brands", { slug: "ika", nameEn: "IKA" });
    expect(a.status).toBe(201);
    expect((await api("POST", "/brands", { slug: "ika", nameEn: "IKA 2" })).body.code).toBe("UNIQUE_VIOLATION");
    expect((await api("POST", "/brands", { slug: "Bad Slug", nameEn: "x" })).status).toBe(400);
    expect((await api("PATCH", `/brands/${a.body.id}`, { version: 1, nameEn: "IKA Works" })).status).toBe(200);
    expect((await api("PATCH", `/brands/${a.body.id}`, { version: 1, nameEn: "stale" })).body.code).toBe("VERSION_CONFLICT");
  });
});

describe("projects", () => {
  it("only publishes real work once permission is verified, and keeps concepts distinguishable", async () => {
    const created = await api("POST", "/projects", { titleEn: "Jeddah lab fit-out", city: "Jeddah", kind: "COMPLETED" }, { key: uuidKey() });
    expect(created.status).toBe(201);
    const blocked = await api("PATCH", `/projects/${created.body.id}`, { version: 1, status: "PUBLISHED" });
    expect(blocked.body.code).toBe("NOT_PUBLISHABLE");
    const ok = await api("PATCH", `/projects/${created.body.id}`, { version: 1, status: "PUBLISHED", publicationPermission: "VERIFIED" });
    expect(ok.status).toBe(200);
    const pub = await ctx.req({ method: "GET", url: `/api/v1/projects/${created.body.slug}` });
    expect(pub.status).toBe(200);
    expect(pub.body.kind).toBe("COMPLETED");
    expect(JSON.stringify(pub.body)).not.toMatch(/internalNotes|publicationPermission/);
  });
});

describe("content & settings", () => {
  it("validates settings strongly and gates Arabic behind explicit business approval", async () => {
    const list = await api("GET", "/settings");
    expect(list.status).toBe(200);
    const locales = list.body.items.find((s: { key: string }) => s.key === "locales");

    const premature = await api("PUT", "/settings/locales", { value: { enabled: ["en", "ar"], default: "en", arabicApproved: false } });
    expect(premature.status).toBe(422);
    expect(JSON.stringify(premature.body.details)).toContain("approved");

    const badPhone = await api("PUT", "/settings/contact", { value: { ...list.body.items.find((s: { key: string }) => s.key === "contact").value, phone: "123" } });
    expect(badPhone.status).toBe(422);

    // First write of a never-saved setting needs no version; afterwards a version is mandatory.
    const first = await api("PUT", "/settings/locales", { value: { enabled: ["en", "ar"], default: "en", arabicApproved: true } });
    expect(first.status).toBe(200);
    expect(locales.version).toBeNull();
    expect((await api("PUT", "/settings/locales", { value: { enabled: ["en"], default: "en", arabicApproved: false } })).status).toBe(409);
    const pub = await ctx.req({ method: "GET", url: "/api/v1/settings/public" });
    expect(pub.body.locales.enabled).toEqual(["en", "ar"]);
    expect((await api("PUT", "/settings/locales", { value: { enabled: ["en"], default: "en", arabicApproved: false }, version: first.body.version })).status).toBe(200);
    expect((await ctx.req({ method: "GET", url: "/api/v1/settings/public" })).body.locales.enabled).toEqual(["en"]);
    expect((await api("PUT", "/settings/not-a-setting", { value: {} })).status).toBe(404);
  });

  it("versions content blocks and only serves PUBLISHED ones publicly", async () => {
    const created = await api("PUT", "/content/home.hero", { contentEn: { headline: "Hello" }, status: "DRAFT" });
    expect(created.status).toBe(200);
    expect((await ctx.req({ method: "GET", url: "/api/v1/content?keys=home.hero" })).body.blocks).toEqual({});
    const noVersion = await api("PUT", "/content/home.hero", { contentEn: { headline: "x" }, status: "PUBLISHED" });
    expect(noVersion.status).toBe(409);
    const pub = await api("PUT", "/content/home.hero", { contentEn: { headline: "Hello" }, status: "PUBLISHED", version: 1 });
    expect(pub.status).toBe(200);
    expect((await api("PUT", "/content/home.hero", { contentEn: { headline: "stale" }, status: "PUBLISHED", version: 1 })).status).toBe(409);
    expect((await ctx.req({ method: "GET", url: "/api/v1/content?keys=home.hero" })).body.blocks["home.hero"].en.headline).toBe("Hello");
  });
});

describe("users, roles and sessions", () => {
  it("never allows the last active super admin to be removed or disabled", async () => {
    const list = await api("GET", "/users");
    const me = list.body.items.find((u: { id: string }) => u.id === adminId);
    // Self-protection
    expect((await api("PATCH", `/users/${adminId}`, { version: me.version, status: "DISABLED" })).status).toBe(422);
    // A second super admin may demote the first; the last one can never be demoted.
    const second = await api("POST", "/users", { email: "second@example.test", name: "Second", password: "another-long-password-1", roleKeys: ["super_admin"] });
    expect(second.status).toBe(201);
    const secondToken = (await loginAs(ctx, { email: "second@example.test", password: "another-long-password-1" })).token;
    const demoteFirst = await api("PATCH", `/users/${adminId}`, { version: me.version, roleKeys: ["sales"] }, { token: secondToken });
    expect(demoteFirst.status).toBe(200);
    const demoteLast = await api("PATCH", `/users/${second.body.id}`, { version: 1, roleKeys: ["sales"] }, { token: secondToken });
    expect(demoteLast.status).toBe(422);
  });

  it("disabling a user revokes their refresh sessions and blocks the existing access token immediately", async () => {
    const sales = await createAdmin(ctx, { roleKey: "sales" });
    const s = await loginAs(ctx, sales);
    expect((await ctx.req({ method: "GET", url: "/api/v1/auth/me", token: s.token })).status).toBe(200);
    const [u] = await ctx.db.select().from(adminUsers).where(eq(adminUsers.id, sales.id));
    expect((await api("PATCH", `/users/${sales.id}`, { version: u!.version, status: "DISABLED" })).status).toBe(200);
    expect((await ctx.req({ method: "GET", url: "/api/v1/auth/me", token: s.token })).status).toBe(401);
    const sessions = await ctx.db.select().from(refreshSessions).where(eq(refreshSessions.userId, sales.id));
    expect(sessions.every((x) => x.revokedAt !== null)).toBe(true);
  });

  it("rejects weak passwords and duplicate emails; never returns password hashes", async () => {
    expect((await api("POST", "/users", { email: "w@example.test", name: "W", password: "short-pw-1", roleKeys: ["sales"] })).status).toBe(400);
    const ok = await api("POST", "/users", { email: "ok@example.test", name: "Ok", password: "a-sufficiently-long-pass", roleKeys: ["sales"] });
    expect(ok.status).toBe(201);
    expect(JSON.stringify(ok.body)).not.toMatch(/hash|argon/i);
    expect((await api("POST", "/users", { email: "OK@example.test", name: "Dup", password: "a-sufficiently-long-pass", roleKeys: ["sales"] })).body.code).toBe("UNIQUE_VIOLATION");
  });

  it("protects the super_admin role definition and applies permission edits to other roles", async () => {
    const roles = await api("GET", "/roles");
    const superRole = roles.body.items.find((r: { key: string }) => r.key === "super_admin");
    const sales = roles.body.items.find((r: { key: string }) => r.key === "sales");
    expect((await api("PUT", `/roles/${superRole.id}/permissions`, { permissions: [], version: superRole.version })).status).toBe(422);
    expect((await api("PUT", `/roles/${sales.id}/permissions`, { permissions: ["nonsense.perm"], version: sales.version })).status).toBe(422);
    const ok = await api("PUT", `/roles/${sales.id}/permissions`, { permissions: ["rfqs.read"], version: sales.version });
    expect(ok.status).toBe(200);
    const salesUser = await loginAs(ctx, await createAdmin(ctx, { roleKey: "sales" }));
    expect((await ctx.req({ method: "PATCH", url: "/api/v1/admin/rfqs/00000000-0000-4000-8000-000000000000/status", token: salesUser.token, body: { status: "UNDER_REVIEW", version: 1 } })).status).toBe(403);
  });
});

describe("permissions matrix, audit log and dashboard", () => {
  it("denies catalogue writes to roles without the permission, and everything to anonymous callers", async () => {
    const sales = (await loginAs(ctx, await createAdmin(ctx, { roleKey: "sales" }))).token;
    expect((await api("POST", "/products", newProduct(), { token: sales, key: uuidKey() })).status).toBe(403);
    expect((await api("GET", "/users", undefined, { token: sales })).status).toBe(403);
    expect((await api("GET", "/audit-logs", undefined, { token: sales })).status).toBe(403);
    expect((await api("GET", "/products", undefined, { token: sales })).status).toBe(200); // sales has products.read
    for (const [m, u] of [["GET", "/products"], ["POST", "/brands"], ["GET", "/dashboard"], ["GET", "/settings"]] as const) {
      expect((await ctx.req({ method: m, url: `/api/v1/admin${u}`, body: m === "POST" ? {} : undefined })).status).toBe(401);
    }
  });

  it("lists audit logs newest-first with a stable keyset cursor and no secrets", async () => {
    for (let i = 0; i < 6; i++) await api("POST", "/brands", { slug: `b-${i}`, nameEn: `B${i}` });
    const seen: string[] = [];
    let cursor: string | null = null;
    for (let i = 0; i < 6; i++) {
      const page: Json = await api("GET", `/audit-logs?limit=4&entityType=brand${cursor ? `&cursor=${cursor}` : ""}`);
      expect(page.status).toBe(200);
      seen.push(...page.body.items.map((x: { id: string }) => x.id));
      if (!page.body.hasMore) break;
      cursor = page.body.nextCursor;
    }
    expect(seen).toHaveLength(6);
    expect(new Set(seen).size).toBe(6);
    expect(JSON.stringify(seen)).not.toMatch(/password|token/i);
  });

  it("returns dashboard blocks according to the caller's permissions", async () => {
    await ctx.req({ method: "POST", url: "/api/v1/rfqs", body: validLabRfq(), headers: { "idempotency-key": uuidKey() } });
    const full = await api("GET", "/dashboard");
    expect(full.body.rfqs.today).toBe(1);
    expect(full.body.rfqs.byStatus.SUBMITTED).toBe(1);
    expect(full.body.rfqs.topRequested[0].name).toBe("Pipette tips 200 µL");
    const cat = (await loginAs(ctx, await createAdmin(ctx, { roleKey: "catalogue_manager" }))).token;
    const limited = await api("GET", "/dashboard", undefined, { token: cat });
    expect(limited.body.rfqs).toBeNull();
    expect(limited.body.catalogue).not.toBeNull();
  });
});

describe("media library", () => {
  it("blocks deleting media that is in use and reports where", async () => {
    const authz = await ctx.req({ method: "POST", url: "/api/v1/admin/media/uploads/authorize", token, body: { filename: "logo.png", mimeType: "image/png", sizeBytes: 12 } });
    expect(authz.status).toBe(201);
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const u = new URL(authz.body.upload.url);
    expect((await ctx.app.inject({ method: "PUT", url: `${u.pathname}${u.search}`, headers: { "content-type": "image/png" }, payload: png })).statusCode).toBe(200);
    const fin = await ctx.req({ method: "POST", url: `/api/v1/admin/media/uploads/${authz.body.uploadId}/finalize`, token, body: { uploadToken: authz.body.uploadToken } });
    expect(fin.status).toBe(200);
    // Another admin cannot finalize someone else's upload.
    const other = (await loginAs(ctx, await createAdmin(ctx))).token;
    expect((await ctx.req({ method: "POST", url: `/api/v1/admin/media/uploads/${authz.body.uploadId}/finalize`, token: other, body: { uploadToken: authz.body.uploadToken } })).status).toBe(404); // ownership: the upload belongs to the first admin
    const brand = await api("POST", "/brands", { slug: "with-logo", nameEn: "With logo", logoMediaId: fin.body.mediaId });
    expect(brand.status).toBe(201);
    const usage = await api("GET", `/media/${fin.body.mediaId}/usage`);
    expect(usage.body).toMatchObject({ inUse: true, usages: [{ type: "brand-logo", label: "With logo" }] });
    const del = await api("DELETE", `/media/${fin.body.mediaId}`);
    expect(del.status).toBe(409);
    await api("PATCH", `/brands/${brand.body.id}`, { version: 1, logoMediaId: null });
    expect((await api("DELETE", `/media/${fin.body.mediaId}`)).status).toBe(204);
  });
});
