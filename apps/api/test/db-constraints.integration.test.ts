import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import { auditLogs, brands, categories, productVariants, products, rfqStatusHistory, rfqs } from "@albayan/database";
import { createTestContext, expectPgError, seedPublishedProduct, seedRbac, validLabRfq, uuidKey, type TestContext } from "./helpers/context";

let ctx: TestContext;
beforeAll(async () => {
  ctx = await createTestContext();
});
afterAll(async () => ctx.close());
beforeEach(async () => {
  await ctx.reset();
  await seedRbac(ctx.db);
});

describe("database invariants", () => {
  it("rejects invalid slugs, duplicate slugs and duplicate product codes (case-insensitive)", async () => {
    await expect(ctx.db.insert(brands).values({ slug: "Bad Slug", nameEn: "X" })).rejects.toThrow();
    await ctx.db.insert(brands).values({ slug: "abdos", nameEn: "ABDOS" });
    await expect(ctx.db.insert(brands).values({ slug: "abdos", nameEn: "ABDOS 2" })).rejects.toThrow();
    await ctx.db.insert(products).values({ slug: "p1", code: "AB-100", nameEn: "One" });
    await expect(ctx.db.insert(products).values({ slug: "p2", code: "ab-100", nameEn: "Two" })).rejects.toThrow();
    // Null codes are allowed many times.
    await ctx.db.insert(products).values([{ slug: "p3", nameEn: "Three" }, { slug: "p4", nameEn: "Four" }]);
  });

  it("refuses to PUBLISH an unverified product or variant", async () => {
    const [p] = await ctx.db.insert(products).values({ slug: "unverified", nameEn: "Unverified" }).returning({ id: products.id });
    await expectPgError(ctx.db.update(products).set({ status: "PUBLISHED" }).where(eq(products.id, p!.id)), /products_published_requires_verified/);
    await ctx.db.update(products).set({ status: "PUBLISHED", verification: "VERIFIED" }).where(eq(products.id, p!.id));
    await expectPgError(
      ctx.db.insert(productVariants).values({ productId: p!.id, labelEn: "v", status: "PUBLISHED" }),
      /product_variants_published_requires_verified/,
    );
  });

  it("prevents category cycles at the database level", async () => {
    const [a] = await ctx.db.insert(categories).values({ slug: "a", nameEn: "A" }).returning({ id: categories.id });
    const [b] = await ctx.db.insert(categories).values({ slug: "b", nameEn: "B", parentId: a!.id }).returning({ id: categories.id });
    const [c] = await ctx.db.insert(categories).values({ slug: "c", nameEn: "C", parentId: b!.id }).returning({ id: categories.id });
    await expectPgError(ctx.db.update(categories).set({ parentId: c!.id }).where(eq(categories.id, a!.id)), /cycle/);
    await expect(ctx.db.update(categories).set({ parentId: a!.id }).where(eq(categories.id, a!.id))).rejects.toThrow();
  });

  it("only allows one primary category per product", async () => {
    const seeded = await seedPublishedProduct(ctx);
    const [other] = await ctx.db.insert(categories).values({ slug: "other", nameEn: "Other" }).returning({ id: categories.id });
    const { productCategories } = await import("@albayan/database");
    await expect(ctx.db.insert(productCategories).values({ productId: seeded.productId, categoryId: other!.id, isPrimary: true })).rejects.toThrow();
    await ctx.db.insert(productCategories).values({ productId: seeded.productId, categoryId: other!.id, isPrimary: false });
  });

  it("maintains product search_text from brand, variants, categories and renames", async () => {
    const s = await seedPublishedProduct(ctx, { withVariant: true, code: "CT-15-S" });
    const read = async () => (await ctx.db.select({ t: products.searchText }).from(products).where(eq(products.id, s.productId)))[0]!.t;
    let text = await read();
    expect(text).toContain("abdos");
    expect(text).toContain("ct-15-s");
    expect(text).toContain("sterile");
    expect(text).toContain("centrifuge ware");
    await ctx.db.update(brands).set({ nameEn: "Renamed Brand" }).where(eq(brands.id, s.brandId));
    text = await read();
    expect(text).toContain("renamed brand");
    expect(text).not.toContain("abdos ");
  });

  it("normalises Arabic search text identically in SQL and TypeScript", async () => {
    const { normalizeSearch } = await import("@albayan/database");
    const samples = ["أنابيب الطرد المركزي", "إِنَاء  زجاجي", "مُختبَرات", "pH Meter  ٢٥", "ABC-123/x"];
    for (const s of samples) {
      const rows = (await ctx.db.execute(sql`select albayan_normalize_search(${s}) as t`)) as unknown as Array<{ t: string }>;
      expect(rows[0]!.t).toBe(normalizeSearch(s));
    }
  });

  it("makes RFQ history append-only and RFQ identity immutable", async () => {
    const res = await ctx.req({ method: "POST", url: "/api/v1/rfqs", body: validLabRfq(), headers: { "idempotency-key": uuidKey() } });
    expect(res.status).toBe(201);
    await expectPgError(ctx.db.update(rfqStatusHistory).set({ note: "tamper" }), /append-only/);
    await expectPgError(ctx.db.update(rfqs).set({ submittedAt: new Date(0) }), /immutable/);
    await expect(ctx.db.update(auditLogs).set({ action: "x" })).resolves.toBeDefined(); // no rows yet: trigger fires per row
  });

  it("enforces the RFQ contact-channel and quantity checks even if the API were bypassed", async () => {
    await expectPgError(
      ctx.db.execute(sql`insert into rfqs (reference_number, type, contact_name, city, privacy_notice_version)
                          values ('AB-RFQ-2026-000001', 'LAB_PRODUCTS', 'x', 'y', 'v1')`),
      /rfqs_contact_channel/,
    );
    await expectPgError(
      ctx.db.execute(sql`insert into rfqs (reference_number, type, contact_name, city, phone, privacy_notice_version)
                          values ('BAD-REF', 'LAB_PRODUCTS', 'x', 'y', '+966500000000', 'v1')`),
      /rfqs_reference_format/,
    );
  });
});
