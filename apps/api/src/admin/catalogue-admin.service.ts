import { Inject, Injectable } from "@nestjs/common";
import { and, asc, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import {
  brands,
  categories,
  escapeLike,
  furnitureCategories,
  mediaAssets,
  productCategories,
  productDocuments,
  productMedia,
  productVariants,
  products,
  projectMedia,
  projects,
  rfqItems,
  type Database,
  type Transaction,
} from "@albayan/database";
import { DB } from "../database/database.module";
import { AuditService } from "../audit/audit.service";
import { IdempotencyService } from "../common/idempotency.service";
import { RevalidationService, CacheTags } from "../common/revalidation.service";
import { conflict, notFound, unprocessable } from "../common/errors";
import { pageResult } from "../common/pagination";
import type { AuditContext } from "../common/request-context";
import { definedOnly, updateVersioned } from "../common/versioned";
import { STORAGE, type StorageDriver } from "../storage/storage.driver";
import { slugify } from "./admin.schemas";
import type {
  AdminPageQueryDto,
  AdminProductListQueryDto,
  CreateBrandDto,
  CreateCategoryDto,
  CreateDocumentDto,
  CreateFurnitureDto,
  CreateProductDto,
  CreateProjectDto,
  CreateVariantDto,
  SetProductMediaDto,
  SetProjectMediaDto,
  UpdateBrandDto,
  UpdateCategoryDto,
  UpdateDocumentDto,
  UpdateFurnitureDto,
  UpdateProductDto,
  UpdateProjectDto,
  UpdateVariantDto,
} from "./admin.dto";

type Serialized<T> = { [K in keyof T]: T[K] extends Date ? string : T[K] extends Date | null ? string | null : T[K] };

/** Dates -> ISO strings for the wire. */
export function plain<T extends object>(row: T): Serialized<T> {
  return Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v instanceof Date ? v.toISOString() : v])) as Serialized<T>;
}

const like = (q: string) => `%${escapeLike(q.toLowerCase())}%`;

@Injectable()
export class CatalogueAdminService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(RevalidationService) private readonly revalidate: RevalidationService,
    @Inject(IdempotencyService) private readonly idempotency: IdempotencyService,
    @Inject(STORAGE) private readonly storage: StorageDriver,
  ) {}

  private async record(tx: Transaction, ctx: AuditContext, action: string, entityType: string, entityId: string, summary: Record<string, unknown>, tags: string[]) {
    await this.audit.record(tx, ctx, { action, entityType, entityId, summary });
    await this.revalidate.enqueue(tx, [...tags, CacheTags.sitemap]);
  }

  private mediaUrl(m: { storageKey: string; visibility: string } | null | undefined): string | null {
    return m && m.visibility === "PUBLIC" ? this.storage.publicUrl(m.storageKey) : null;
  }

  // ====================================================================== brands

  async listBrands(q: AdminPageQueryDto) {
    const where: SQL[] = [];
    if (q.status) where.push(eq(brands.status, q.status));
    if (q.q) where.push(sql`(lower(${brands.nameEn}) like ${like(q.q)} escape '\\' or ${brands.slug} like ${like(q.q)} escape '\\')`);
    const cond = where.length ? and(...where) : undefined;
    const [{ total } = { total: 0 }] = await this.db.select({ total: sql<number>`count(*)::int` }).from(brands).where(cond);
    const rows = await this.db
      .select({ brand: brands, productCount: sql<number>`(select count(*)::int from ${products} p where p.brand_id = ${brands.id})` })
      .from(brands)
      .where(cond)
      .orderBy(asc(brands.sortOrder), asc(brands.nameEn), asc(brands.id))
      .limit(q.pageSize)
      .offset((q.page - 1) * q.pageSize);
    return pageResult(rows.map((r) => ({ ...plain(r.brand), productCount: r.productCount })), q.page, q.pageSize, total);
  }

  async getBrand(id: string) {
    const [b] = await this.db.select().from(brands).where(eq(brands.id, id));
    if (!b) throw notFound("Brand not found.");
    return plain(b);
  }

  async createBrand(input: CreateBrandDto, ctx: AuditContext) {
    return this.db.transaction(async (tx) => {
      const [row] = await tx.insert(brands).values(this.brandValues(input) as typeof brands.$inferInsert).returning();
      await this.record(tx, ctx, "BRAND_CREATED", "brand", row!.id, { slug: row!.slug, status: row!.status }, [CacheTags.brands]);
      return plain(row!);
    });
  }

  private brandValues(input: Partial<CreateBrandDto>) {
    const { version: _v, ...rest } = input as Partial<CreateBrandDto> & { version?: number };
    return definedOnly(rest) as Partial<typeof brands.$inferInsert>;
  }

  async updateBrand(id: string, input: UpdateBrandDto, ctx: AuditContext) {
    return this.db.transaction(async (tx) => {
      const [before] = await tx.select({ slug: brands.slug, status: brands.status }).from(brands).where(eq(brands.id, id));
      const values = this.brandValues(input);
      const row = await updateVersioned(tx, brands, id, input.version, values, "Brand");
      await this.record(tx, ctx, row.status !== before?.status ? `BRAND_${row.status}` : "BRAND_UPDATED", "brand", id, { changed: Object.keys(values), from: before?.status, to: row.status }, [
        CacheTags.brands, CacheTags.brand(row.slug), CacheTags.brand(before?.slug ?? row.slug), CacheTags.products,
      ]);
      return plain(row);
    });
  }

  async deleteBrand(id: string, ctx: AuditContext) {
    await this.db.transaction(async (tx) => {
      const [b] = await tx.select({ slug: brands.slug }).from(brands).where(eq(brands.id, id)).for("update");
      if (!b) throw notFound("Brand not found.");
      const [{ n } = { n: 0 }] = await tx.select({ n: sql<number>`count(*)::int` }).from(products).where(eq(products.brandId, id));
      if (n > 0) throw conflict("IN_USE", `This brand has ${n} product(s). Archive it instead of deleting.`, { products: n });
      await tx.delete(brands).where(eq(brands.id, id));
      await this.record(tx, ctx, "BRAND_DELETED", "brand", id, { slug: b.slug }, [CacheTags.brands, CacheTags.brand(b.slug)]);
    });
  }

  // ====================================================================== categories

  async listCategories(q: AdminPageQueryDto) {
    const where: SQL[] = [];
    if (q.status) where.push(eq(categories.status, q.status));
    if (q.q) where.push(sql`(lower(${categories.nameEn}) like ${like(q.q)} escape '\\' or ${categories.slug} like ${like(q.q)} escape '\\')`);
    const cond = where.length ? and(...where) : undefined;
    const [{ total } = { total: 0 }] = await this.db.select({ total: sql<number>`count(*)::int` }).from(categories).where(cond);
    const rows = await this.db
      .select({ c: categories, productCount: sql<number>`(select count(*)::int from ${productCategories} pc where pc.category_id = ${categories.id})` })
      .from(categories)
      .where(cond)
      .orderBy(asc(categories.sortOrder), asc(categories.nameEn), asc(categories.id))
      .limit(q.pageSize)
      .offset((q.page - 1) * q.pageSize);
    return pageResult(rows.map((r) => ({ ...plain(r.c), productCount: r.productCount })), q.page, q.pageSize, total);
  }

  async getCategory(id: string) {
    const [c] = await this.db.select().from(categories).where(eq(categories.id, id));
    if (!c) throw notFound("Category not found.");
    return plain(c);
  }

  async createCategory(input: CreateCategoryDto, ctx: AuditContext) {
    return this.db.transaction(async (tx) => {
      const [row] = await tx.insert(categories).values(definedOnly(input) as typeof categories.$inferInsert).returning();
      await this.record(tx, ctx, "CATEGORY_CREATED", "category", row!.id, { slug: row!.slug }, [CacheTags.categories]);
      return plain(row!);
    });
  }

  async updateCategory(id: string, input: UpdateCategoryDto, ctx: AuditContext) {
    return this.db.transaction(async (tx) => {
      const [before] = await tx.select({ slug: categories.slug }).from(categories).where(eq(categories.id, id));
      const { version, ...rest } = input;
      const values = definedOnly(rest);
      // The DB trigger rejects cycles (mapped to CATEGORY_CYCLE); this gives the editor a precise message first.
      if (values.parentId) await this.assertNoCategoryCycle(tx, id, values.parentId);
      const row = await updateVersioned(tx, categories, id, version, values, "Category");
      await this.record(tx, ctx, "CATEGORY_UPDATED", "category", id, { changed: Object.keys(values) }, [
        CacheTags.categories, CacheTags.category(row.slug), CacheTags.category(before?.slug ?? row.slug), CacheTags.products,
      ]);
      return plain(row);
    });
  }

  private async assertNoCategoryCycle(tx: Transaction, id: string, newParentId: string) {
    if (id === newParentId) throw unprocessable("CATEGORY_CYCLE", "A category cannot be its own parent.");
    const rows = (await tx.execute(sql`
      with recursive ancestors(id, parent_id) as (
        select id, parent_id from categories where id = ${newParentId}
        union select c.id, c.parent_id from categories c join ancestors a on c.id = a.parent_id)
      select 1 as hit from ancestors where id = ${id}`)) as unknown as unknown[];
    if (rows.length > 0) throw unprocessable("CATEGORY_CYCLE", "That parent would create a loop in the category tree.");
  }

  async deleteCategory(id: string, ctx: AuditContext) {
    await this.db.transaction(async (tx) => {
      const [c] = await tx.select({ slug: categories.slug }).from(categories).where(eq(categories.id, id)).for("update");
      if (!c) throw notFound("Category not found.");
      const [{ kids } = { kids: 0 }] = await tx.select({ kids: sql<number>`count(*)::int` }).from(categories).where(eq(categories.parentId, id));
      const [{ prods } = { prods: 0 }] = await tx.select({ prods: sql<number>`count(*)::int` }).from(productCategories).where(eq(productCategories.categoryId, id));
      if (kids + prods > 0) throw conflict("IN_USE", `This category still has ${kids} sub-categories and ${prods} products. Archive it instead.`, { children: kids, products: prods });
      await tx.delete(categories).where(eq(categories.id, id));
      await this.record(tx, ctx, "CATEGORY_DELETED", "category", id, { slug: c.slug }, [CacheTags.categories]);
    });
  }

  // ====================================================================== products

  async listProducts(q: AdminProductListQueryDto) {
    const where: SQL[] = [];
    if (q.status) where.push(eq(products.status, q.status));
    if (q.verification) where.push(eq(products.verification, q.verification));
    if (q.brandId) where.push(eq(products.brandId, q.brandId));
    if (q.featured !== undefined) where.push(eq(products.featured, q.featured));
    if (q.categoryId) where.push(sql`exists (select 1 from ${productCategories} pc where pc.product_id = ${products.id} and pc.category_id = ${q.categoryId})`);
    if (q.missingTranslation) where.push(sql`(${products.nameAr} is null or ${products.descriptionAr} is null)`);
    if (q.missingMedia) where.push(sql`not exists (select 1 from ${productMedia} pm where pm.product_id = ${products.id})`);
    if (q.q) where.push(sql`(${products.searchText} like ${like(q.q)} escape '\\' or lower(coalesce(${products.code}, '')) like ${like(q.q)} escape '\\' or ${products.slug} like ${like(q.q)} escape '\\')`);
    const cond = where.length ? and(...where) : undefined;
    const [{ total } = { total: 0 }] = await this.db.select({ total: sql<number>`count(*)::int` }).from(products).where(cond);
    const rows = await this.db
      .select({
        id: products.id, slug: products.slug, code: products.code, nameEn: products.nameEn, nameAr: products.nameAr, status: products.status,
        verification: products.verification, featured: products.featured, brandName: brands.nameEn, updatedAt: products.updatedAt, version: products.version,
        hasArabic: sql<boolean>`(${products.nameAr} is not null and ${products.descriptionAr} is not null)`,
        variantCount: sql<number>`(select count(*)::int from ${productVariants} v where v.product_id = ${products.id})`,
        hasMedia: sql<boolean>`exists (select 1 from ${productMedia} pm where pm.product_id = ${products.id})`,
      })
      .from(products)
      .leftJoin(brands, eq(brands.id, products.brandId))
      .where(cond)
      .orderBy(desc(products.updatedAt), desc(products.id))
      .limit(q.pageSize)
      .offset((q.page - 1) * q.pageSize);
    return pageResult(rows.map((r) => plain(r)), q.page, q.pageSize, total);
  }

  async getProduct(id: string) {
    const [p] = await this.db.select().from(products).where(eq(products.id, id));
    if (!p) throw notFound("Product not found.", "PRODUCT_NOT_FOUND");
    const [cats, variants, docs, media] = await Promise.all([
      this.db.select().from(productCategories).where(eq(productCategories.productId, id)),
      this.db.select().from(productVariants).where(eq(productVariants.productId, id)).orderBy(asc(productVariants.sortOrder), asc(productVariants.id)),
      this.db.select().from(productDocuments).where(eq(productDocuments.productId, id)).orderBy(asc(productDocuments.createdAt), asc(productDocuments.id)),
      this.db
        .select({ m: mediaAssets, pm: productMedia })
        .from(productMedia)
        .innerJoin(mediaAssets, eq(mediaAssets.id, productMedia.mediaId))
        .where(eq(productMedia.productId, id))
        .orderBy(desc(productMedia.isPrimary), asc(productMedia.sortOrder), asc(mediaAssets.id)),
    ]);
    return {
      ...plain(p),
      categoryIds: cats.map((c) => c.categoryId),
      primaryCategoryId: cats.find((c) => c.isPrimary)?.categoryId ?? null,
      variants: variants.map((v) => plain(v)),
      documents: docs.map((d) => plain(d)),
      media: media.map(({ m, pm }) => ({ id: m.id, filename: m.originalFilename, url: this.mediaUrl(m), altEn: m.altEn, altAr: m.altAr, isPrimary: pm.isPrimary, sortOrder: pm.sortOrder })),
    };
  }

  private async uniqueSlug(tx: Transaction, table: typeof products | typeof projects, base: string): Promise<string> {
    const rows = await tx.select({ slug: table.slug }).from(table).where(sql`${table.slug} = ${base} or ${table.slug} like ${`${escapeLike(base)}-%`} escape '\\'`);
    const taken = new Set(rows.map((r) => r.slug));
    if (!taken.has(base)) return base;
    for (let i = 2; i < 1000; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`;
    return `${base}-${Date.now()}`;
  }

  private productValues(input: Partial<CreateProductDto>) {
    const { categoryIds: _c, primaryCategoryId: _p, ...rest } = input;
    return definedOnly(rest) as Partial<typeof products.$inferInsert>;
  }

  /** Idempotent create: a retried POST (double click, network retry) returns the first result instead of a duplicate. */
  async createProduct(input: CreateProductDto, ctx: AuditContext, idempotencyKey: string) {
    const result = await this.idempotency.run(
      { scope: `admin:${ctx.actorId}`, key: idempotencyKey, method: "POST", route: "/api/v1/admin/products", request: input, successStatus: 201 },
      async (tx) => {
        this.assertProductPublishable(input.status ?? "DRAFT", input.verification ?? "PENDING");
        const slug = input.slug ?? (await this.uniqueSlug(tx, products, slugify(input.nameEn)));
        const [row] = await tx
          .insert(products)
          .values({ ...(this.productValues(input) as typeof products.$inferInsert), slug, publishedAt: input.status === "PUBLISHED" ? new Date() : null })
          .returning();
        await this.setProductCategories(tx, row!.id, input.categoryIds ?? [], input.primaryCategoryId ?? null);
        await this.record(tx, ctx, "PRODUCT_CREATED", "product", row!.id, { slug, code: row!.code, status: row!.status }, [CacheTags.products, CacheTags.product(slug), CacheTags.categories, CacheTags.brands]);
        return { ...plain(row!), categoryIds: input.categoryIds ?? [] };
      },
    );
    return result;
  }

  private assertProductPublishable(status: string, verification: string) {
    if (status === "PUBLISHED" && verification !== "VERIFIED") {
      throw unprocessable("NOT_PUBLISHABLE", "Product details must be marked as verified before the product can be published.");
    }
  }

  private async setProductCategories(tx: Transaction, productId: string, ids: string[], primary: string | null) {
    const unique = [...new Set(ids)];
    if (primary && !unique.includes(primary)) throw unprocessable("VALIDATION_FAILED", "The primary category must be one of the product's categories.");
    await tx.delete(productCategories).where(eq(productCategories.productId, productId));
    if (unique.length === 0) return;
    const primaryId = primary ?? unique[0]!;
    await tx.insert(productCategories).values(unique.map((categoryId) => ({ productId, categoryId, isPrimary: categoryId === primaryId })));
  }

  async updateProduct(id: string, input: UpdateProductDto, ctx: AuditContext) {
    return this.db.transaction(async (tx) => {
      const [current] = await tx.select().from(products).where(eq(products.id, id)).for("update");
      if (!current) throw notFound("Product not found.", "PRODUCT_NOT_FOUND");
      if (current.version !== input.version) {
        throw conflict("PRODUCT_VERSION_CONFLICT", "This product was modified by another user. Reload it to review the latest version before saving.", { currentVersion: current.version, yourVersion: input.version });
      }
      const { version, categoryIds, primaryCategoryId, ...rest } = input;
      const values = definedOnly(rest) as Partial<typeof products.$inferInsert>;
      const nextStatus = values.status ?? current.status;
      this.assertProductPublishable(nextStatus, values.verification ?? current.verification);
      if (nextStatus === "PUBLISHED" && !current.publishedAt) values.publishedAt = new Date();
      const row = await updateVersioned(tx, products, id, version, values, "Product", "PRODUCT_VERSION_CONFLICT");
      if (categoryIds !== undefined) await this.setProductCategories(tx, id, categoryIds, primaryCategoryId ?? null);
      await this.record(tx, ctx, current.status !== row.status ? `PRODUCT_${row.status}` : "PRODUCT_UPDATED", "product", id, { changed: Object.keys(values), from: current.status, to: row.status }, [
        CacheTags.products, CacheTags.product(row.slug), CacheTags.product(current.slug), CacheTags.categories, CacheTags.brands,
      ]);
      const cats = await tx.select({ id: productCategories.categoryId }).from(productCategories).where(eq(productCategories.productId, id));
      return { ...plain(row), categoryIds: cats.map((c) => c.id) };
    });
  }

  async deleteProduct(id: string, ctx: AuditContext) {
    await this.db.transaction(async (tx) => {
      const [p] = await tx.select({ slug: products.slug }).from(products).where(eq(products.id, id)).for("update");
      if (!p) throw notFound("Product not found.", "PRODUCT_NOT_FOUND");
      const [{ n } = { n: 0 }] = await tx.select({ n: sql<number>`count(*)::int` }).from(rfqItems).where(eq(rfqItems.productId, id));
      if (n > 0) throw conflict("IN_USE", `This product is referenced by ${n} quotation request line(s). Archive it instead of deleting it.`, { rfqLines: n });
      await tx.delete(products).where(eq(products.id, id));
      await this.record(tx, ctx, "PRODUCT_DELETED", "product", id, { slug: p.slug }, [CacheTags.products, CacheTags.product(p.slug)]);
    });
  }

  // ---- variants

  async createVariant(productId: string, input: CreateVariantDto, ctx: AuditContext) {
    return this.db.transaction(async (tx) => {
      const [p] = await tx.select({ slug: products.slug }).from(products).where(eq(products.id, productId)).for("update");
      if (!p) throw notFound("Product not found.", "PRODUCT_NOT_FOUND");
      this.assertVariantPublishable(input.status ?? "DRAFT", input.verification ?? "PENDING");
      const [row] = await tx.insert(productVariants).values({ ...(definedOnly(input) as typeof productVariants.$inferInsert), productId }).returning();
      await this.record(tx, ctx, "VARIANT_CREATED", "product_variant", row!.id, { productId, itemCode: row!.itemCode }, [CacheTags.products, CacheTags.product(p.slug)]);
      return plain(row!);
    });
  }

  private assertVariantPublishable(status: string, verification: string) {
    if (status === "PUBLISHED" && verification !== "VERIFIED") {
      throw unprocessable("NOT_PUBLISHABLE", "Variant details (item code, pack size, sterility…) must be verified before the variant can be published.");
    }
  }

  async updateVariant(id: string, input: UpdateVariantDto, ctx: AuditContext) {
    return this.db.transaction(async (tx) => {
      const [cur] = await tx
        .select({ status: productVariants.status, verification: productVariants.verification, productId: productVariants.productId, slug: products.slug })
        .from(productVariants)
        .innerJoin(products, eq(products.id, productVariants.productId))
        .where(eq(productVariants.id, id));
      if (!cur) throw notFound("Variant not found.");
      const { version, ...rest } = input;
      const values = definedOnly(rest) as Partial<typeof productVariants.$inferInsert>;
      this.assertVariantPublishable(values.status ?? cur.status, values.verification ?? cur.verification);
      const row = await updateVersioned(tx, productVariants, id, version, values, "Variant");
      await this.record(tx, ctx, "VARIANT_UPDATED", "product_variant", id, { changed: Object.keys(values) }, [CacheTags.products, CacheTags.product(cur.slug)]);
      return plain(row);
    });
  }

  async deleteVariant(id: string, ctx: AuditContext) {
    await this.db.transaction(async (tx) => {
      const [cur] = await tx.select({ slug: products.slug }).from(productVariants).innerJoin(products, eq(products.id, productVariants.productId)).where(eq(productVariants.id, id));
      if (!cur) throw notFound("Variant not found.");
      const [{ n } = { n: 0 }] = await tx.select({ n: sql<number>`count(*)::int` }).from(rfqItems).where(eq(rfqItems.variantId, id));
      if (n > 0) throw conflict("IN_USE", `This variant is referenced by ${n} quotation request line(s). Archive it instead of deleting it.`, { rfqLines: n });
      await tx.delete(productVariants).where(eq(productVariants.id, id));
      await this.record(tx, ctx, "VARIANT_DELETED", "product_variant", id, {}, [CacheTags.products, CacheTags.product(cur.slug)]);
    });
  }

  // ---- product media & documents

  /** Replaces the product's gallery. Guarded by the product version so two editors cannot clobber each other. */
  async setProductMedia(productId: string, input: SetProductMediaDto, ctx: AuditContext) {
    return this.db.transaction(async (tx) => {
      const ids = input.items.map((i) => i.mediaId);
      if (new Set(ids).size !== ids.length) throw unprocessable("VALIDATION_FAILED", "The same image was added twice.");
      if (input.items.filter((i) => i.isPrimary).length > 1) throw unprocessable("VALIDATION_FAILED", "Only one image can be primary.");
      if (ids.length) {
        const found = await tx.select({ id: mediaAssets.id, visibility: mediaAssets.visibility, mime: mediaAssets.mimeType }).from(mediaAssets).where(inArray(mediaAssets.id, ids));
        if (found.length !== ids.length) throw unprocessable("VALIDATION_FAILED", "One of the selected images no longer exists.");
        if (found.some((f) => f.visibility !== "PUBLIC" || !f.mime.startsWith("image/"))) throw unprocessable("VALIDATION_FAILED", "Product media must be public images.");
      }
      const row = await updateVersioned(tx, products, productId, input.version, {}, "Product", "PRODUCT_VERSION_CONFLICT");
      await tx.delete(productMedia).where(eq(productMedia.productId, productId));
      if (input.items.length) await tx.insert(productMedia).values(input.items.map((i) => ({ productId, ...i })));
      await this.record(tx, ctx, "PRODUCT_MEDIA_UPDATED", "product", productId, { count: input.items.length }, [CacheTags.products, CacheTags.product(row.slug)]);
      return { ok: true as const, version: row.version };
    });
  }

  async createDocument(productId: string, input: CreateDocumentDto, ctx: AuditContext) {
    return this.db.transaction(async (tx) => {
      const [p] = await tx.select({ slug: products.slug }).from(products).where(eq(products.id, productId));
      if (!p) throw notFound("Product not found.", "PRODUCT_NOT_FOUND");
      const [row] = await tx.insert(productDocuments).values({ ...(definedOnly(input) as typeof productDocuments.$inferInsert), productId }).returning();
      await this.record(tx, ctx, "PRODUCT_DOCUMENT_ADDED", "product", productId, { documentId: row!.id, type: row!.type }, [CacheTags.product(p.slug)]);
      return plain(row!);
    });
  }

  async updateDocument(id: string, input: UpdateDocumentDto, ctx: AuditContext) {
    return this.db.transaction(async (tx) => {
      const [row] = await tx.update(productDocuments).set(definedOnly(input) as Partial<typeof productDocuments.$inferInsert>).where(eq(productDocuments.id, id)).returning();
      if (!row) throw notFound("Document not found.");
      const [p] = await tx.select({ slug: products.slug }).from(products).where(eq(products.id, row.productId));
      await this.record(tx, ctx, "PRODUCT_DOCUMENT_UPDATED", "product", row.productId, { documentId: id }, [CacheTags.product(p?.slug ?? "")]);
      return plain(row);
    });
  }

  async deleteDocument(id: string, ctx: AuditContext) {
    await this.db.transaction(async (tx) => {
      const [row] = await tx.delete(productDocuments).where(eq(productDocuments.id, id)).returning();
      if (!row) throw notFound("Document not found.");
      const [p] = await tx.select({ slug: products.slug }).from(products).where(eq(products.id, row.productId));
      await this.record(tx, ctx, "PRODUCT_DOCUMENT_REMOVED", "product", row.productId, { documentId: id }, [CacheTags.product(p?.slug ?? "")]);
    });
  }

  // ====================================================================== furniture categories

  async listFurniture(q: AdminPageQueryDto) {
    const cond = q.status ? eq(furnitureCategories.status, q.status) : undefined;
    const [{ total } = { total: 0 }] = await this.db.select({ total: sql<number>`count(*)::int` }).from(furnitureCategories).where(cond);
    const rows = await this.db.select().from(furnitureCategories).where(cond).orderBy(asc(furnitureCategories.sortOrder), asc(furnitureCategories.id)).limit(q.pageSize).offset((q.page - 1) * q.pageSize);
    return pageResult(rows.map((r) => plain(r)), q.page, q.pageSize, total);
  }

  async getFurniture(id: string) {
    const [f] = await this.db.select().from(furnitureCategories).where(eq(furnitureCategories.id, id));
    if (!f) throw notFound("Furniture category not found.");
    return plain(f);
  }

  async createFurniture(input: CreateFurnitureDto, ctx: AuditContext) {
    return this.db.transaction(async (tx) => {
      const [row] = await tx.insert(furnitureCategories).values(definedOnly(input) as typeof furnitureCategories.$inferInsert).returning();
      await this.record(tx, ctx, "FURNITURE_CREATED", "furniture_category", row!.id, { slug: row!.slug }, [CacheTags.furniture]);
      return plain(row!);
    });
  }

  async updateFurniture(id: string, input: UpdateFurnitureDto, ctx: AuditContext) {
    return this.db.transaction(async (tx) => {
      const { version, ...rest } = input;
      const values = definedOnly(rest) as Partial<typeof furnitureCategories.$inferInsert>;
      const row = await updateVersioned(tx, furnitureCategories, id, version, values, "Furniture category");
      await this.record(tx, ctx, "FURNITURE_UPDATED", "furniture_category", id, { changed: Object.keys(values) }, [CacheTags.furniture, CacheTags.projects]);
      return plain(row);
    });
  }

  async deleteFurniture(id: string, ctx: AuditContext) {
    await this.db.transaction(async (tx) => {
      const [{ n } = { n: 0 }] = await tx.select({ n: sql<number>`count(*)::int` }).from(projects).where(eq(projects.furnitureCategoryId, id));
      if (n > 0) throw conflict("IN_USE", `${n} project(s) use this furniture category. Archive it instead.`, { projects: n });
      const rows = await tx.delete(furnitureCategories).where(eq(furnitureCategories.id, id)).returning({ id: furnitureCategories.id });
      if (rows.length === 0) throw notFound("Furniture category not found.");
      await this.record(tx, ctx, "FURNITURE_DELETED", "furniture_category", id, {}, [CacheTags.furniture]);
    });
  }

  // ====================================================================== projects

  async listProjects(q: AdminPageQueryDto) {
    const where: SQL[] = [];
    if (q.status) where.push(eq(projects.status, q.status));
    if (q.q) where.push(sql`(lower(${projects.titleEn}) like ${like(q.q)} escape '\\' or lower(coalesce(${projects.city}, '')) like ${like(q.q)} escape '\\')`);
    const cond = where.length ? and(...where) : undefined;
    const [{ total } = { total: 0 }] = await this.db.select({ total: sql<number>`count(*)::int` }).from(projects).where(cond);
    const rows = await this.db.select().from(projects).where(cond).orderBy(desc(projects.updatedAt), desc(projects.id)).limit(q.pageSize).offset((q.page - 1) * q.pageSize);
    return pageResult(rows.map((r) => plain(r)), q.page, q.pageSize, total);
  }

  async getProject(id: string) {
    const [p] = await this.db.select().from(projects).where(eq(projects.id, id));
    if (!p) throw notFound("Project not found.");
    const media = await this.db
      .select({ m: mediaAssets, pm: projectMedia })
      .from(projectMedia)
      .innerJoin(mediaAssets, eq(mediaAssets.id, projectMedia.mediaId))
      .where(eq(projectMedia.projectId, id))
      .orderBy(asc(projectMedia.sortOrder), asc(mediaAssets.id));
    return { ...plain(p), media: media.map(({ m, pm }) => ({ id: m.id, filename: m.originalFilename, url: this.mediaUrl(m), altEn: m.altEn, altAr: m.altAr, role: pm.role, sortOrder: pm.sortOrder })) };
  }

  private assertProjectPublishable(status: string, permission: string) {
    if (status === "PUBLISHED" && permission !== "VERIFIED") {
      throw unprocessable("NOT_PUBLISHABLE", "Real project work can only be published after permission to publish has been confirmed.");
    }
  }

  async createProject(input: CreateProjectDto, ctx: AuditContext, idempotencyKey: string) {
    return this.idempotency.run(
      { scope: `admin:${ctx.actorId}`, key: idempotencyKey, method: "POST", route: "/api/v1/admin/projects", request: input, successStatus: 201 },
      async (tx) => {
        this.assertProjectPublishable(input.status ?? "DRAFT", input.publicationPermission ?? "PENDING");
        const slug = input.slug ?? (await this.uniqueSlug(tx, projects, slugify(input.titleEn)));
        const [row] = await tx
          .insert(projects)
          .values({ ...(definedOnly(input) as typeof projects.$inferInsert), slug, publishedAt: input.status === "PUBLISHED" ? new Date() : null })
          .returning();
        await this.record(tx, ctx, "PROJECT_CREATED", "project", row!.id, { slug, status: row!.status, kind: row!.kind }, [CacheTags.projects, CacheTags.project(slug)]);
        return plain(row!);
      },
    );
  }

  async updateProject(id: string, input: UpdateProjectDto, ctx: AuditContext) {
    return this.db.transaction(async (tx) => {
      const [cur] = await tx.select().from(projects).where(eq(projects.id, id)).for("update");
      if (!cur) throw notFound("Project not found.");
      const { version, ...rest } = input;
      const values = definedOnly(rest) as Partial<typeof projects.$inferInsert>;
      const nextStatus = values.status ?? cur.status;
      this.assertProjectPublishable(nextStatus, values.publicationPermission ?? cur.publicationPermission);
      if (nextStatus === "PUBLISHED" && !cur.publishedAt) values.publishedAt = new Date();
      const row = await updateVersioned(tx, projects, id, version, values, "Project");
      await this.record(tx, ctx, cur.status !== row.status ? `PROJECT_${row.status}` : "PROJECT_UPDATED", "project", id, { changed: Object.keys(values), from: cur.status, to: row.status }, [
        CacheTags.projects, CacheTags.project(row.slug), CacheTags.project(cur.slug),
      ]);
      return plain(row);
    });
  }

  async setProjectMedia(projectId: string, input: SetProjectMediaDto, ctx: AuditContext) {
    return this.db.transaction(async (tx) => {
      const ids = input.items.map((i) => i.mediaId);
      if (new Set(ids).size !== ids.length) throw unprocessable("VALIDATION_FAILED", "The same image was added twice.");
      if (ids.length) {
        const found = await tx.select({ id: mediaAssets.id, visibility: mediaAssets.visibility }).from(mediaAssets).where(inArray(mediaAssets.id, ids));
        if (found.length !== ids.length) throw unprocessable("VALIDATION_FAILED", "One of the selected images no longer exists.");
        // Customer photos stay private until approved: only PUBLIC media can be attached to a published page.
        if (found.some((f) => f.visibility !== "PUBLIC")) throw unprocessable("VALIDATION_FAILED", "Project media must be public images.");
      }
      const row = await updateVersioned(tx, projects, projectId, input.version, {}, "Project");
      await tx.delete(projectMedia).where(eq(projectMedia.projectId, projectId));
      if (input.items.length) await tx.insert(projectMedia).values(input.items.map((i) => ({ projectId, ...i })));
      await this.record(tx, ctx, "PROJECT_MEDIA_UPDATED", "project", projectId, { count: input.items.length }, [CacheTags.projects, CacheTags.project(row.slug)]);
      return { ok: true as const, version: row.version };
    });
  }

  async deleteProject(id: string, ctx: AuditContext) {
    await this.db.transaction(async (tx) => {
      const [row] = await tx.delete(projects).where(eq(projects.id, id)).returning({ slug: projects.slug });
      if (!row) throw notFound("Project not found.");
      await this.record(tx, ctx, "PROJECT_DELETED", "project", id, { slug: row.slug }, [CacheTags.projects, CacheTags.project(row.slug)]);
    });
  }
}
