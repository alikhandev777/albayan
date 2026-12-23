import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { brands, categories, productCategories, productDocuments, productVariants, products } from "@albayan/database";
import { createTestContext, seedRbac, type TestContext } from "./helpers/context";

let ctx: TestContext;
beforeAll(async () => {
  ctx = await createTestContext();
});
afterAll(async () => ctx.close());
beforeEach(async () => {
  await ctx.reset();
  await seedRbac(ctx.db);
});

async function fixture() {
  const [abdos] = await ctx.db.insert(brands).values({ slug: "abdos", nameEn: "ABDOS", status: "PUBLISHED", internalNotes: "SECRET NOTE", authorizationVerification: "PENDING", approvedClaimEn: "Official distributor" }).returning();
  const [draftBrand] = await ctx.db.insert(brands).values({ slug: "hidden-brand", nameEn: "Hidden", status: "DRAFT" }).returning();
  const [parent] = await ctx.db.insert(categories).values({ slug: "glassware", nameEn: "Glassware", status: "PUBLISHED" }).returning();
  const [child] = await ctx.db.insert(categories).values({ slug: "tubes", nameEn: "Tubes", parentId: parent!.id, status: "PUBLISHED" }).returning();
  await ctx.db.insert(categories).values({ slug: "empty-cat", nameEn: "Empty", status: "PUBLISHED" });
  const [draftCat] = await ctx.db.insert(categories).values({ slug: "draft-cat", nameEn: "Draft cat", status: "DRAFT" }).returning();

  const mk = async (slug: string, nameEn: string, extra: Partial<typeof products.$inferInsert> = {}) =>
    (await ctx.db.insert(products).values({ slug, nameEn, status: "PUBLISHED", verification: "VERIFIED", ...extra }).returning())[0]!;

  const tube = await mk("conical-tube-15", "15 mL conical centrifuge tubes", { code: "CT-15", brandId: abdos!.id, internalNotes: "COST PRICE 4.20" });
  const pipette = await mk("pipette-tips", "Pipette tips 200 µL", { code: "PT-200", brandId: abdos!.id });
  const phMeter = await mk("ph-meter", "Benchtop pH meter", { code: "PH-100", brandId: draftBrand!.id });
  const arabic = await mk("arabic-product", "Centrifuge tube rack", { nameAr: "حامل أنابيب الطرد المركزي" });
  const draft = await mk("draft-product", "Draft secret product", { status: "DRAFT", verification: "PENDING" });
  await ctx.db.insert(productCategories).values([
    { productId: tube.id, categoryId: child!.id, isPrimary: true },
    { productId: pipette.id, categoryId: parent!.id, isPrimary: true },
    { productId: draft.id, categoryId: draftCat!.id, isPrimary: true },
  ]);
  await ctx.db.insert(productVariants).values([
    { productId: tube.id, itemCode: "CT-15-S", labelEn: "Sterile, bag of 25", sterility: "Sterile", material: "Polypropylene", status: "PUBLISHED", verification: "VERIFIED", sortOrder: 1 },
    { productId: tube.id, itemCode: "CT-15-N", labelEn: "Non-sterile, bag of 500", sterility: "Non-sterile", material: "Polypropylene", status: "PUBLISHED", verification: "VERIFIED", sortOrder: 2 },
    { productId: tube.id, itemCode: "CT-15-DRAFT", labelEn: "Unverified variant", status: "DRAFT" },
  ]);
  await ctx.db.insert(productDocuments).values([
    { productId: tube.id, titleEn: "Verified data sheet", externalUrl: "https://example.test/ok.pdf", verification: "VERIFIED" },
    { productId: tube.id, titleEn: "Unverified data sheet", externalUrl: "https://example.test/pending.pdf", verification: "PENDING" },
  ]);
  return { abdos: abdos!, tube, pipette, phMeter, arabic, draft };
}

const get = (url: string) => ctx.req({ method: "GET", url });

describe("product search", () => {
  it("finds the brief's example searches: '15 ml tube', 'pH meter'", async () => {
    await fixture();
    const tube = await get("/api/v1/products?q=15%20ml%20tube");
    expect(tube.status).toBe(200);
    expect(tube.body.items.map((i: { slug: string }) => i.slug)).toEqual(["conical-tube-15"]);
    const ph = await get("/api/v1/products?q=pH%20meter");
    expect(ph.body.items.map((i: { slug: string }) => i.slug)).toEqual(["ph-meter"]);
  });

  it("ranks an exact product/variant code above name matches", async () => {
    await fixture();
    const byVariant = await get("/api/v1/products?q=CT-15-S");
    expect(byVariant.body.items[0].slug).toBe("conical-tube-15");
    const byCode = await get("/api/v1/products?q=pt-200");
    expect(byCode.body.items[0].slug).toBe("pipette-tips");
  });

  it("matches brand and category names, and Arabic text with normalisation", async () => {
    await fixture();
    expect((await get("/api/v1/products?q=abdos")).body.total).toBe(2);
    expect((await get("/api/v1/products?q=tubes")).body.items.some((i: { slug: string }) => i.slug === "conical-tube-15")).toBe(true);
    const ar = await get(`/api/v1/products?q=${encodeURIComponent("انابيب الطرد")}`); // without hamza forms / diacritics
    expect(ar.body.items.map((i: { slug: string }) => i.slug)).toContain("arabic-product");
  });

  it("never matches or reveals draft products or draft-variant codes", async () => {
    await fixture();
    expect((await get("/api/v1/products?q=secret")).body.total).toBe(0);
    expect((await get("/api/v1/products?q=CT-15-DRAFT")).body.total).toBe(0);
    expect((await get("/api/v1/products/draft-product")).status).toBe(404);
  });

  it("returns an empty, well-formed page (not an error) when nothing matches, so the UI can offer 'Send us your item code'", async () => {
    await fixture();
    const res = await get("/api/v1/products?q=zzz-unknown-9999");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ items: [], total: 0, totalPages: 1 });
  });

  it("treats LIKE wildcards in the query as literal text", async () => {
    await fixture();
    expect((await get("/api/v1/products?q=%25")).body.total).toBe(0);
    expect((await get("/api/v1/products?q=_")).body.total).toBe(0);
  });

  it("paginates deterministically with no overlap between pages", async () => {
    for (let i = 0; i < 7; i++) await ctx.db.insert(products).values({ slug: `same-name-${i}`, nameEn: "Identical name", status: "PUBLISHED", verification: "VERIFIED" });
    const seen: string[] = [];
    for (const page of [1, 2, 3, 4]) {
      const r = await get(`/api/v1/products?page=${page}&pageSize=2`);
      seen.push(...r.body.items.map((i: { id: string }) => i.id));
      expect(r.body.totalPages).toBe(4);
    }
    expect(seen).toHaveLength(7);
    expect(new Set(seen).size).toBe(7);
  });

  it("filters by brand, by category including its subtree, and by variant attribute", async () => {
    await fixture();
    expect((await get("/api/v1/products?brand=abdos")).body.total).toBe(2);
    expect((await get("/api/v1/products?brand=hidden-brand")).body.total).toBe(0); // draft brand is not a public filter
    const parent = await get("/api/v1/products?category=glassware"); // tube lives in child "tubes"
    expect(parent.body.items.map((i: { slug: string }) => i.slug).sort()).toEqual(["conical-tube-15", "pipette-tips"]);
    expect((await get("/api/v1/products?category=tubes")).body.total).toBe(1);
    expect((await get("/api/v1/products?sterility=sterile")).body.total).toBe(1);
    expect((await get("/api/v1/products?material=polypropylene")).body.total).toBe(1);
  });

  it("hides a draft brand from a published product's card", async () => {
    await fixture();
    const ph = await get("/api/v1/products/ph-meter");
    expect(ph.body.brand).toBeNull();
  });

  it("provides facets derived from actual data", async () => {
    await fixture();
    const f = await get("/api/v1/products/facets");
    expect(f.status).toBe(200);
    expect(f.body.brands).toEqual([expect.objectContaining({ slug: "abdos", count: 2 })]);
    expect(f.body.sterility.map((s: { value: string }) => s.value)).toEqual(["non-sterile", "sterile"]);
  });
});

describe("product detail privacy", () => {
  it("exposes only published variants and verified documents, and never internal fields", async () => {
    await fixture();
    const res = await get("/api/v1/products/conical-tube-15");
    expect(res.status).toBe(200);
    expect(res.body.variants.map((v: { itemCode: string }) => v.itemCode)).toEqual(["CT-15-S", "CT-15-N"]);
    expect(res.body.documents.map((d: { titleEn: string }) => d.titleEn)).toEqual(["Verified data sheet"]);
    const raw = JSON.stringify(res.body);
    expect(raw).not.toMatch(/COST PRICE|internalNotes|verification|SECRET NOTE|CT-15-DRAFT/);
  });
});

describe("brands & categories", () => {
  it("lists only published brands and never leaks internal notes or an unverified authorization claim", async () => {
    await fixture();
    const list = await get("/api/v1/brands");
    expect(list.body.items.map((b: { slug: string }) => b.slug)).toEqual(["abdos"]);
    const one = await get("/api/v1/brands/abdos");
    expect(one.body.approvedClaimEn).toBeNull(); // claim exists but authorization is not VERIFIED
    expect(JSON.stringify(one.body)).not.toMatch(/SECRET NOTE|Official distributor|internalNotes/);
    expect((await get("/api/v1/brands/hidden-brand")).status).toBe(404);

    await ctx.db.update(brands).set({ authorizationVerification: "VERIFIED" }).where(eq(brands.slug, "abdos"));
    expect((await get("/api/v1/brands/abdos")).body.approvedClaimEn).toBe("Official distributor");
  });

  it("hides empty categories by default, can include them, rolls child counts up, and never shows drafts", async () => {
    await fixture();
    const hidden = await get("/api/v1/categories");
    expect(hidden.body.items.map((c: { slug: string }) => c.slug).sort()).toEqual(["glassware", "tubes"]);
    const parent = hidden.body.items.find((c: { slug: string }) => c.slug === "glassware");
    expect(parent.productCount).toBe(2); // pipette (own) + tube (via child)
    const all = await get("/api/v1/categories?includeEmpty=true");
    expect(all.body.items.map((c: { slug: string }) => c.slug)).toContain("empty-cat");
    expect(all.body.items.map((c: { slug: string }) => c.slug)).not.toContain("draft-cat");
    const detail = await get("/api/v1/categories/glassware");
    expect(detail.body.children.map((c: { slug: string }) => c.slug)).toEqual(["tubes"]);
    expect((await get("/api/v1/categories/tubes")).body.ancestors.map((a: { slug: string }) => a.slug)).toEqual(["glassware"]);
    expect((await get("/api/v1/categories/draft-cat")).status).toBe(404);
  });

  it("serves one canonical product page regardless of how many categories it belongs to", async () => {
    const f = await fixture();
    await ctx.db.insert(productCategories).values({ productId: f.tube.id, categoryId: (await ctx.db.select().from(categories).where(eq(categories.slug, "empty-cat")))[0]!.id });
    const res = await get("/api/v1/products/conical-tube-15");
    expect(res.body.categories.map((c: { slug: string }) => c.slug).sort()).toEqual(["empty-cat", "tubes"]);
    expect((await get("/api/v1/products?q=15%20ml")).body.total).toBe(1); // still a single record in search
  });
});

describe("settings, content and sitemap", () => {
  it("serves brief-derived default contact settings and English-only locales until Arabic is approved", async () => {
    const res = await get("/api/v1/settings/public");
    expect(res.status).toBe(200);
    expect(res.body.contact.phone).toBe("+966596558374");
    expect(res.body.contact.email).toBe("sales1@albayan-trading.com");
    expect(res.body.locales.enabled).toEqual(["en"]);
    expect(res.body.whatsappStarterEn).toContain("Hello Albayan");
  });

  it("includes only published content/products in the sitemap data", async () => {
    await fixture();
    const res = await get("/api/v1/sitemap-data");
    expect(res.body.products.map((p: { slug: string }) => p.slug)).not.toContain("draft-product");
    expect(res.body.brands.map((b: { slug: string }) => b.slug)).toEqual(["abdos"]);
  });

  it("accepts a contact enquiry, normalises the phone and queues the notification atomically", async () => {
    const ok = await ctx.req({ method: "POST", url: "/api/v1/contact", body: { name: "Test Person", phone: "0551234567", message: "Hello there, please call.", privacyAccepted: true, privacyNoticeVersion: "v1" } });
    expect(ok.status).toBe(201);
    const { contactEnquiries, outboxEvents } = await import("@albayan/database");
    expect((await ctx.db.select().from(contactEnquiries))[0]!.phone).toBe("+966551234567");
    expect((await ctx.db.select().from(outboxEvents)).map((o) => o.topic)).toEqual(["contact.received"]);
    const bad = await ctx.req({ method: "POST", url: "/api/v1/contact", body: { name: "T", message: "x", privacyAccepted: true, privacyNoticeVersion: "v1" } });
    expect(bad.status).toBe(400);
  });
});
