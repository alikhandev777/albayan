import { Inject, Injectable } from "@nestjs/common";
import { and, asc, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import {
  brands,
  categories,
  contactEnquiries,
  contentBlocks,
  escapeLike,
  furnitureCategories,
  mediaAssets,
  normalizeSearch,
  outboxEvents,
  productCategories,
  productDocuments,
  productMedia,
  productVariants,
  products,
  projectMedia,
  projects,
  searchTokens,
  siteSettings,
  DEFAULT_SETTINGS,
  type Database,
} from "@albayan/database";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { DB } from "../database/database.module";
import { notFound } from "../common/errors";
import { pageResult } from "../common/pagination";
import { STORAGE, type StorageDriver } from "../storage/storage.driver";

type MediaRow = { key: string; altEn: string | null; altAr: string | null; width: number | null; height: number | null };
type Image = { url: string; altEn: string | null; altAr: string | null; width: number | null; height: number | null };

export type ProductListParams = {
  q?: string;
  brand?: string;
  category?: string;
  sterility?: string;
  material?: string;
  featured?: boolean;
  page: number;
  pageSize: number;
};

const like = (token: string) => `%${escapeLike(token)}%`;

@Injectable()
export class PublicCatalogueService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(STORAGE) private readonly storage: StorageDriver,
  ) {}

  private image(m: MediaRow | null | undefined): Image | null {
    if (!m) return null;
    const url = this.storage.publicUrl(m.key);
    return url ? { url, altEn: m.altEn, altAr: m.altAr, width: m.width, height: m.height } : null;
  }

  // ------------------------------------------------------------------ products

  /** Published products visible to the public, narrowed by the (all optional) catalogue filters. */
  private productFilters(p: ProductListParams): SQL[] {
    const where: SQL[] = [eq(products.status, "PUBLISHED")];
    for (const token of searchTokens(p.q ?? "")) {
      where.push(sql`${products.searchText} like ${like(token)} escape '\\'`);
    }
    if (p.brand) {
      where.push(sql`${products.brandId} = (select b.id from ${brands} b where b.slug = ${p.brand} and b.status = 'PUBLISHED')`);
    }
    if (p.category) {
      where.push(sql`exists (
        select 1 from ${productCategories} pc
        where pc.product_id = ${products.id} and pc.category_id in (${this.categorySubtree(p.category)})
      )`);
    }
    if (p.sterility) {
      where.push(sql`exists (select 1 from ${productVariants} v where v.product_id = ${products.id} and v.status = 'PUBLISHED' and lower(v.sterility) = ${p.sterility.toLowerCase()})`);
    }
    if (p.material) {
      where.push(sql`exists (select 1 from ${productVariants} v where v.product_id = ${products.id} and v.status = 'PUBLISHED' and lower(v.material) = ${p.material.toLowerCase()})`);
    }
    if (p.featured) where.push(eq(products.featured, true));
    return where;
  }

  /** A category and all of its published descendants. */
  private categorySubtree(slug: string): SQL {
    return sql`with recursive tree(id) as (
        select c.id from ${categories} c where c.slug = ${slug} and c.status = 'PUBLISHED'
        union
        select c.id from ${categories} c join tree t on c.parent_id = t.id where c.status = 'PUBLISHED'
      ) select id from tree`;
  }

  async listProducts(params: ProductListParams) {
    const where = and(...this.productFilters(params));
    const qn = normalizeSearch(params.q ?? "");

    // Exact/near-exact code matches first (product code OR any published variant item code), then name prefix, then the rest.
    const rank = qn
      ? sql<number>`case
          when lower(coalesce(${products.code}, '')) = ${qn}
            or exists (select 1 from ${productVariants} v where v.product_id = ${products.id} and v.status = 'PUBLISHED' and lower(v.item_code) = ${qn}) then 0
          when lower(coalesce(${products.code}, '')) like ${`${escapeLike(qn)}%`} escape '\\'
            or exists (select 1 from ${productVariants} v where v.product_id = ${products.id} and v.status = 'PUBLISHED' and lower(v.item_code) like ${`${escapeLike(qn)}%`} escape '\\') then 1
          when albayan_normalize_search(${products.nameEn}) like ${`${escapeLike(qn)}%`} escape '\\' then 2
          else 3 end`
      : sql<number>`0`;

    const [{ total } = { total: 0 }] = await this.db.select({ total: sql<number>`count(*)::int` }).from(products).where(where);

    const orderBy = qn
      ? [asc(rank), sql`word_similarity(${qn}, ${products.searchText}) desc`, asc(products.nameEn), asc(products.id)]
      : [desc(products.featured), asc(products.nameEn), asc(products.id)]; // stable: id is the final tiebreaker

    const idRows = await this.db
      .select({ id: products.id })
      .from(products)
      .where(where)
      .orderBy(...orderBy)
      .limit(params.pageSize)
      .offset((params.page - 1) * params.pageSize);

    const items = await this.hydrateProducts(idRows.map((r) => r.id));
    return pageResult(items, params.page, params.pageSize, total);
  }

  /** Loads list-card data for a page of product ids using a fixed number of queries (no N+1), preserving order. */
  private async hydrateProducts(ids: string[]) {
    if (ids.length === 0) return [];
    const [rows, cats, images, variantCounts] = await Promise.all([
      this.db
        .select({
          id: products.id,
          slug: products.slug,
          code: products.code,
          nameEn: products.nameEn,
          nameAr: products.nameAr,
          shortDescriptionEn: products.shortDescriptionEn,
          shortDescriptionAr: products.shortDescriptionAr,
          featured: products.featured,
          brandSlug: brands.slug,
          brandNameEn: brands.nameEn,
          brandNameAr: brands.nameAr,
          brandStatus: brands.status,
        })
        .from(products)
        .leftJoin(brands, eq(brands.id, products.brandId))
        .where(inArray(products.id, ids)),
      this.db
        .select({ productId: productCategories.productId, slug: categories.slug, nameEn: categories.nameEn, nameAr: categories.nameAr, isPrimary: productCategories.isPrimary })
        .from(productCategories)
        .innerJoin(categories, eq(categories.id, productCategories.categoryId))
        .where(and(inArray(productCategories.productId, ids), eq(categories.status, "PUBLISHED")))
        .orderBy(desc(productCategories.isPrimary), asc(categories.sortOrder), asc(categories.id)),
      this.db
        .select({
          productId: productMedia.productId,
          key: mediaAssets.storageKey,
          altEn: mediaAssets.altEn,
          altAr: mediaAssets.altAr,
          width: mediaAssets.width,
          height: mediaAssets.height,
        })
        .from(productMedia)
        .innerJoin(mediaAssets, eq(mediaAssets.id, productMedia.mediaId))
        .where(and(inArray(productMedia.productId, ids), eq(mediaAssets.visibility, "PUBLIC")))
        .orderBy(desc(productMedia.isPrimary), asc(productMedia.sortOrder), asc(mediaAssets.id)),
      this.db
        .select({ productId: productVariants.productId, n: sql<number>`count(*)::int` })
        .from(productVariants)
        .where(and(inArray(productVariants.productId, ids), eq(productVariants.status, "PUBLISHED")))
        .groupBy(productVariants.productId),
    ]);
    const byId = new Map(rows.map((r) => [r.id, r]));
    const firstImage = new Map<string, MediaRow>();
    for (const i of images) if (!firstImage.has(i.productId)) firstImage.set(i.productId, i);
    const variantCount = new Map(variantCounts.map((v) => [v.productId, v.n]));

    return ids.flatMap((id) => {
      const r = byId.get(id);
      if (!r) return [];
      return [
        {
          id: r.id,
          slug: r.slug,
          code: r.code,
          nameEn: r.nameEn,
          nameAr: r.nameAr,
          shortDescriptionEn: r.shortDescriptionEn,
          shortDescriptionAr: r.shortDescriptionAr,
          featured: r.featured,
          // A brand that is not public must not leak through a published product.
          brand: r.brandSlug && r.brandStatus === "PUBLISHED" ? { slug: r.brandSlug, nameEn: r.brandNameEn!, nameAr: r.brandNameAr } : null,
          categories: cats.filter((c) => c.productId === id).map(({ slug, nameEn, nameAr }) => ({ slug, nameEn, nameAr })),
          image: this.image(firstImage.get(id)),
          variantCount: variantCount.get(id) ?? 0,
        },
      ];
    });
  }

  async productFacets(params: Omit<ProductListParams, "page" | "pageSize">) {
    const where = and(...this.productFilters({ ...params, page: 1, pageSize: 1 }));
    const matching = this.db.$with("matching").as(this.db.select({ id: products.id, brandId: products.brandId }).from(products).where(where));
    const [brandRows, categoryRows, sterility, material] = await Promise.all([
      this.db
        .with(matching)
        .select({ slug: brands.slug, nameEn: brands.nameEn, nameAr: brands.nameAr, count: sql<number>`count(*)::int` })
        .from(matching)
        .innerJoin(brands, and(eq(brands.id, matching.brandId), eq(brands.status, "PUBLISHED")))
        .groupBy(brands.id)
        .orderBy(asc(brands.sortOrder), asc(brands.nameEn), asc(brands.id)),
      this.db
        .with(matching)
        .select({ slug: categories.slug, nameEn: categories.nameEn, nameAr: categories.nameAr, count: sql<number>`count(*)::int` })
        .from(matching)
        .innerJoin(productCategories, eq(productCategories.productId, matching.id))
        .innerJoin(categories, and(eq(categories.id, productCategories.categoryId), eq(categories.status, "PUBLISHED")))
        .groupBy(categories.id)
        .orderBy(asc(categories.sortOrder), asc(categories.nameEn), asc(categories.id)),
      this.variantFacet(where, productVariants.sterility),
      this.variantFacet(where, productVariants.material),
    ]);
    return { brands: brandRows, categories: categoryRows, sterility, material };
  }

  private async variantFacet(productFilter: SQL | undefined, column: AnyPgColumn) {
    const rows = await this.db
      .select({ label: sql<string>`min(${column})`, value: sql<string>`lower(${column})`, count: sql<number>`count(distinct ${productVariants.productId})::int` })
      .from(productVariants)
      .innerJoin(products, eq(products.id, productVariants.productId))
      .where(and(eq(productVariants.status, "PUBLISHED"), sql`${column} is not null`, productFilter))
      .groupBy(sql`lower(${column})`)
      .orderBy(sql`lower(${column})`);
    return rows.map((r) => ({ value: r.value, label: r.label, count: r.count }));
  }

  async getProduct(slug: string) {
    const [p] = await this.db
      .select()
      .from(products)
      .where(and(eq(products.slug, slug), eq(products.status, "PUBLISHED")))
      .limit(1);
    if (!p) throw notFound("Product not found.", "PRODUCT_NOT_FOUND");

    const [card, variants, images, docs] = await Promise.all([
      this.hydrateProducts([p.id]),
      this.db
        .select()
        .from(productVariants)
        .where(and(eq(productVariants.productId, p.id), eq(productVariants.status, "PUBLISHED")))
        .orderBy(asc(productVariants.sortOrder), asc(productVariants.id)),
      this.db
        .select({ key: mediaAssets.storageKey, altEn: mediaAssets.altEn, altAr: mediaAssets.altAr, width: mediaAssets.width, height: mediaAssets.height })
        .from(productMedia)
        .innerJoin(mediaAssets, eq(mediaAssets.id, productMedia.mediaId))
        .where(and(eq(productMedia.productId, p.id), eq(mediaAssets.visibility, "PUBLIC")))
        .orderBy(desc(productMedia.isPrimary), asc(productMedia.sortOrder), asc(mediaAssets.id)),
      this.db
        .select({ id: productDocuments.id, type: productDocuments.type, titleEn: productDocuments.titleEn, titleAr: productDocuments.titleAr, documentDate: productDocuments.documentDate, externalUrl: productDocuments.externalUrl, key: mediaAssets.storageKey, visibility: mediaAssets.visibility })
        .from(productDocuments)
        .leftJoin(mediaAssets, eq(mediaAssets.id, productDocuments.mediaId))
        .where(and(eq(productDocuments.productId, p.id), eq(productDocuments.verification, "VERIFIED")))
        .orderBy(asc(productDocuments.createdAt), asc(productDocuments.id)),
    ]);
    const base = card[0];
    if (!base) throw notFound("Product not found.", "PRODUCT_NOT_FOUND");
    return {
      ...base,
      descriptionEn: p.descriptionEn,
      descriptionAr: p.descriptionAr,
      specifications: p.specifications,
      variants: variants.map((v) => ({
        id: v.id,
        itemCode: v.itemCode,
        labelEn: v.labelEn,
        labelAr: v.labelAr,
        packSize: v.packSize,
        material: v.material,
        capacity: v.capacity,
        sterility: v.sterility,
        closure: v.closure,
        compatibility: v.compatibility,
        attributes: v.attributes,
      })),
      images: images.flatMap((i) => this.image(i) ?? []),
      documents: docs.flatMap((d) => {
        const url = d.externalUrl ?? (d.key && d.visibility === "PUBLIC" ? this.storage.publicUrl(d.key) : null);
        return url ? [{ id: d.id, type: d.type, titleEn: d.titleEn, titleAr: d.titleAr, url, documentDate: d.documentDate }] : [];
      }),
      seoTitleEn: p.seoTitleEn,
      seoTitleAr: p.seoTitleAr,
      seoDescriptionEn: p.seoDescriptionEn,
      seoDescriptionAr: p.seoDescriptionAr,
      canonicalOverride: p.canonicalOverride,
      updatedAt: p.updatedAt.toISOString(),
    };
  }

  // ------------------------------------------------------------------ brands

  private publishedProductCountByBrand() {
    return sql<number>`(select count(*)::int from ${products} p where p.brand_id = ${brands.id} and p.status = 'PUBLISHED')`;
  }

  async listBrands() {
    const rows = await this.db
      .select({
        id: brands.id,
        slug: brands.slug,
        nameEn: brands.nameEn,
        nameAr: brands.nameAr,
        descriptionEn: brands.descriptionEn,
        descriptionAr: brands.descriptionAr,
        productCount: this.publishedProductCountByBrand(),
        logoKey: mediaAssets.storageKey,
        logoAltEn: mediaAssets.altEn,
        logoAltAr: mediaAssets.altAr,
        logoW: mediaAssets.width,
        logoH: mediaAssets.height,
      })
      .from(brands)
      .leftJoin(mediaAssets, eq(mediaAssets.id, brands.logoMediaId))
      .where(eq(brands.status, "PUBLISHED"))
      .orderBy(asc(brands.sortOrder), asc(brands.nameEn), asc(brands.id));
    return { items: rows.map(({ logoKey, logoAltEn, logoAltAr, logoW, logoH, ...b }) => ({ ...b, logo: logoKey ? this.image({ key: logoKey, altEn: logoAltEn, altAr: logoAltAr, width: logoW, height: logoH }) : null })) };
  }

  async getBrand(slug: string) {
    const [b] = await this.db
      .select({
        id: brands.id,
        slug: brands.slug,
        nameEn: brands.nameEn,
        nameAr: brands.nameAr,
        descriptionEn: brands.descriptionEn,
        descriptionAr: brands.descriptionAr,
        manufacturerCatalogueUrl: brands.manufacturerCatalogueUrl,
        // Claims are exposed only when documented AND verified.
        approvedClaimEn: sql<string | null>`case when ${brands.authorizationVerification} = 'VERIFIED' then ${brands.approvedClaimEn} end`,
        approvedClaimAr: sql<string | null>`case when ${brands.authorizationVerification} = 'VERIFIED' then ${brands.approvedClaimAr} end`,
        productCount: this.publishedProductCountByBrand(),
        seoTitleEn: brands.seoTitleEn,
        seoTitleAr: brands.seoTitleAr,
        seoDescriptionEn: brands.seoDescriptionEn,
        seoDescriptionAr: brands.seoDescriptionAr,
        canonicalOverride: brands.canonicalOverride,
        updatedAt: brands.updatedAt,
        logoKey: mediaAssets.storageKey,
        logoAltEn: mediaAssets.altEn,
        logoAltAr: mediaAssets.altAr,
        logoW: mediaAssets.width,
        logoH: mediaAssets.height,
      })
      .from(brands)
      .leftJoin(mediaAssets, eq(mediaAssets.id, brands.logoMediaId))
      .where(and(eq(brands.slug, slug), eq(brands.status, "PUBLISHED")))
      .limit(1);
    if (!b) throw notFound("Brand not found.");
    const cats = await this.db
      .selectDistinct({ slug: categories.slug, nameEn: categories.nameEn, nameAr: categories.nameAr, sortOrder: categories.sortOrder, id: categories.id })
      .from(products)
      .innerJoin(productCategories, eq(productCategories.productId, products.id))
      .innerJoin(categories, and(eq(categories.id, productCategories.categoryId), eq(categories.status, "PUBLISHED")))
      .where(and(eq(products.brandId, b.id), eq(products.status, "PUBLISHED")))
      .orderBy(asc(categories.sortOrder), asc(categories.id));
    const { logoKey, logoAltEn, logoAltAr, logoW, logoH, updatedAt, ...rest } = b;
    return {
      ...rest,
      logo: logoKey ? this.image({ key: logoKey, altEn: logoAltEn, altAr: logoAltAr, width: logoW, height: logoH }) : null,
      categories: cats.map(({ slug: s, nameEn, nameAr }) => ({ slug: s, nameEn, nameAr })),
      updatedAt: updatedAt.toISOString(),
    };
  }

  // ------------------------------------------------------------------ categories

  private async categoryRows(includeEmpty: boolean) {
    // product count includes descendants; an unpublished child never contributes.
    const rows = (await this.db.execute(sql`
      with recursive pub as (
        select id, parent_id, slug from categories where status = 'PUBLISHED'
      ),
      closure(root_id, id) as (
        select id, id from pub
        union all
        select c.root_id, p.id from closure c join pub p on p.parent_id = c.id
      ),
      counts as (
        select cl.root_id as id, count(distinct pc.product_id)::int as n
        from closure cl
        join product_categories pc on pc.category_id = cl.id
        join products pr on pr.id = pc.product_id and pr.status = 'PUBLISHED'
        group by cl.root_id
      )
      select c.id, c.slug, parent.slug as "parentSlug", c.name_en as "nameEn", c.name_ar as "nameAr",
             c.description_en as "descriptionEn", c.description_ar as "descriptionAr", c.sort_order as "sortOrder",
             coalesce(counts.n, 0) as "productCount",
             m.storage_key as "imageKey", m.alt_en as "altEn", m.alt_ar as "altAr", m.width as "width", m.height as "height"
      from categories c
      left join categories parent on parent.id = c.parent_id and parent.status = 'PUBLISHED'
      left join counts on counts.id = c.id
      left join media_assets m on m.id = c.image_media_id
      where c.status = 'PUBLISHED' and (${includeEmpty} or coalesce(counts.n, 0) > 0)
      order by c.sort_order asc, c.name_en asc, c.id asc`)) as unknown as Array<{
      id: string; slug: string; parentSlug: string | null; nameEn: string; nameAr: string | null; descriptionEn: string | null; descriptionAr: string | null;
      productCount: number; imageKey: string | null; altEn: string | null; altAr: string | null; width: number | null; height: number | null;
    }>;
    return rows.map(({ imageKey, altEn, altAr, width, height, ...c }) => ({
      ...c,
      productCount: Number(c.productCount),
      image: imageKey ? this.image({ key: imageKey, altEn, altAr, width, height }) : null,
    }));
  }

  async listCategories(includeEmpty: boolean) {
    return { items: await this.categoryRows(includeEmpty) };
  }

  async getCategory(slug: string) {
    const all = await this.categoryRows(true);
    const cat = all.find((c) => c.slug === slug);
    if (!cat) throw notFound("Category not found.");
    const [seo] = await this.db
      .select({
        seoTitleEn: categories.seoTitleEn,
        seoTitleAr: categories.seoTitleAr,
        seoDescriptionEn: categories.seoDescriptionEn,
        seoDescriptionAr: categories.seoDescriptionAr,
        canonicalOverride: categories.canonicalOverride,
        updatedAt: categories.updatedAt,
      })
      .from(categories)
      .where(eq(categories.id, cat.id));
    const ancestors: Array<{ slug: string; nameEn: string; nameAr: string | null }> = [];
    for (let cur = cat; cur.parentSlug; ) {
      const parent = all.find((c) => c.slug === cur.parentSlug);
      if (!parent) break;
      ancestors.unshift({ slug: parent.slug, nameEn: parent.nameEn, nameAr: parent.nameAr });
      cur = parent;
    }
    return {
      ...cat,
      children: all.filter((c) => c.parentSlug === slug),
      ancestors,
      seoTitleEn: seo?.seoTitleEn ?? null,
      seoTitleAr: seo?.seoTitleAr ?? null,
      seoDescriptionEn: seo?.seoDescriptionEn ?? null,
      seoDescriptionAr: seo?.seoDescriptionAr ?? null,
      canonicalOverride: seo?.canonicalOverride ?? null,
      updatedAt: (seo?.updatedAt ?? new Date()).toISOString(),
    };
  }

  // ------------------------------------------------------------------ furniture & projects

  async listFurniture() {
    const rows = await this.db
      .select({
        id: furnitureCategories.id,
        slug: furnitureCategories.slug,
        kind: furnitureCategories.kind,
        nameEn: furnitureCategories.nameEn,
        nameAr: furnitureCategories.nameAr,
        summaryEn: furnitureCategories.summaryEn,
        summaryAr: furnitureCategories.summaryAr,
        key: mediaAssets.storageKey,
        altEn: mediaAssets.altEn,
        altAr: mediaAssets.altAr,
        width: mediaAssets.width,
        height: mediaAssets.height,
      })
      .from(furnitureCategories)
      .leftJoin(mediaAssets, eq(mediaAssets.id, furnitureCategories.imageMediaId))
      .where(eq(furnitureCategories.status, "PUBLISHED"))
      .orderBy(asc(furnitureCategories.sortOrder), asc(furnitureCategories.id));
    return { items: rows.map(({ key, altEn, altAr, width, height, ...f }) => ({ ...f, image: key ? this.image({ key, altEn, altAr, width, height }) : null })) };
  }

  async getFurniture(slug: string) {
    const [f] = await this.db
      .select()
      .from(furnitureCategories)
      .where(and(eq(furnitureCategories.slug, slug), eq(furnitureCategories.status, "PUBLISHED")))
      .limit(1);
    if (!f) throw notFound("Furniture page not found.");
    const [m] = f.imageMediaId
      ? await this.db.select({ key: mediaAssets.storageKey, altEn: mediaAssets.altEn, altAr: mediaAssets.altAr, width: mediaAssets.width, height: mediaAssets.height }).from(mediaAssets).where(eq(mediaAssets.id, f.imageMediaId))
      : [];
    return {
      id: f.id, slug: f.slug, kind: f.kind, nameEn: f.nameEn, nameAr: f.nameAr, summaryEn: f.summaryEn, summaryAr: f.summaryAr,
      image: this.image(m), contentEn: f.contentEn, contentAr: f.contentAr,
      seoTitleEn: f.seoTitleEn, seoTitleAr: f.seoTitleAr, seoDescriptionEn: f.seoDescriptionEn, seoDescriptionAr: f.seoDescriptionAr,
      canonicalOverride: f.canonicalOverride, updatedAt: f.updatedAt.toISOString(),
    };
  }

  async listProjects(params: { category?: string; kind?: "CONCEPT" | "COMPLETED"; page: number; pageSize: number }) {
    const where: SQL[] = [eq(projects.status, "PUBLISHED")];
    if (params.kind) where.push(eq(projects.kind, params.kind));
    if (params.category) where.push(sql`${projects.furnitureCategoryId} = (select id from ${furnitureCategories} where slug = ${params.category} and status = 'PUBLISHED')`);
    const [{ total } = { total: 0 }] = await this.db.select({ total: sql<number>`count(*)::int` }).from(projects).where(and(...where));
    const rows = await this.db
      .select({
        id: projects.id, slug: projects.slug, titleEn: projects.titleEn, titleAr: projects.titleAr, city: projects.city, roomType: projects.roomType, kind: projects.kind,
        fcSlug: furnitureCategories.slug, fcNameEn: furnitureCategories.nameEn, fcNameAr: furnitureCategories.nameAr,
        cover: sql<string | null>`(select m.storage_key from ${projectMedia} pm join ${mediaAssets} m on m.id = pm.media_id
                                    where pm.project_id = ${projects.id} and pm.role = 'FINISHED' and m.visibility = 'PUBLIC'
                                    order by pm.sort_order asc, m.id asc limit 1)`,
        coverAltEn: sql<string | null>`(select m.alt_en from ${projectMedia} pm join ${mediaAssets} m on m.id = pm.media_id where pm.project_id = ${projects.id} and pm.role = 'FINISHED' and m.visibility = 'PUBLIC' order by pm.sort_order asc, m.id asc limit 1)`,
        coverAltAr: sql<string | null>`(select m.alt_ar from ${projectMedia} pm join ${mediaAssets} m on m.id = pm.media_id where pm.project_id = ${projects.id} and pm.role = 'FINISHED' and m.visibility = 'PUBLIC' order by pm.sort_order asc, m.id asc limit 1)`,
      })
      .from(projects)
      .leftJoin(furnitureCategories, eq(furnitureCategories.id, projects.furnitureCategoryId))
      .where(and(...where))
      .orderBy(desc(projects.publishedAt), desc(projects.id))
      .limit(params.pageSize)
      .offset((params.page - 1) * params.pageSize);
    const items = rows.map((r) => ({
      id: r.id, slug: r.slug, titleEn: r.titleEn, titleAr: r.titleAr, city: r.city, roomType: r.roomType, kind: r.kind,
      furnitureCategory: r.fcSlug ? { slug: r.fcSlug, nameEn: r.fcNameEn!, nameAr: r.fcNameAr } : null,
      image: r.cover ? this.image({ key: r.cover, altEn: r.coverAltEn, altAr: r.coverAltAr, width: null, height: null }) : null,
    }));
    return pageResult(items, params.page, params.pageSize, total);
  }

  async getProject(slug: string) {
    const [p] = await this.db
      .select()
      .from(projects)
      .where(and(eq(projects.slug, slug), eq(projects.status, "PUBLISHED")))
      .limit(1);
    if (!p) throw notFound("Project not found.");
    const [fc] = p.furnitureCategoryId
      ? await this.db.select({ slug: furnitureCategories.slug, nameEn: furnitureCategories.nameEn, nameAr: furnitureCategories.nameAr }).from(furnitureCategories).where(and(eq(furnitureCategories.id, p.furnitureCategoryId), eq(furnitureCategories.status, "PUBLISHED")))
      : [];
    const media = await this.db
      .select({ role: projectMedia.role, key: mediaAssets.storageKey, altEn: mediaAssets.altEn, altAr: mediaAssets.altAr, width: mediaAssets.width, height: mediaAssets.height })
      .from(projectMedia)
      .innerJoin(mediaAssets, eq(mediaAssets.id, projectMedia.mediaId))
      .where(and(eq(projectMedia.projectId, p.id), eq(mediaAssets.visibility, "PUBLIC")))
      .orderBy(asc(projectMedia.sortOrder), asc(mediaAssets.id));
    const images = media.flatMap((m) => {
      const img = this.image(m);
      return img ? [{ ...img, role: m.role }] : [];
    });
    return {
      id: p.id, slug: p.slug, titleEn: p.titleEn, titleAr: p.titleAr, city: p.city, roomType: p.roomType, kind: p.kind,
      furnitureCategory: fc ?? null,
      image: images.find((i) => i.role === "FINISHED") ?? null,
      requirementSummaryEn: p.requirementSummaryEn, requirementSummaryAr: p.requirementSummaryAr,
      scopeEn: p.scopeEn, scopeAr: p.scopeAr, materialsEn: p.materialsEn, materialsAr: p.materialsAr,
      completedOn: p.completedOn, media: images,
      seoTitleEn: p.seoTitleEn, seoTitleAr: p.seoTitleAr, seoDescriptionEn: p.seoDescriptionEn, seoDescriptionAr: p.seoDescriptionAr,
      canonicalOverride: p.canonicalOverride, updatedAt: p.updatedAt.toISOString(),
    };
  }

  // ------------------------------------------------------------------ content, settings, sitemap, contact

  async getContent(keys: string[]) {
    const rows = await this.db.select().from(contentBlocks).where(and(inArray(contentBlocks.key, keys), eq(contentBlocks.status, "PUBLISHED")));
    return { blocks: Object.fromEntries(rows.map((r) => [r.key, { en: r.contentEn, ar: r.contentAr }])) };
  }

  async publicSettings() {
    const rows = await this.db.select().from(siteSettings);
    const stored = new Map(rows.map((r) => [r.key, r.value as Record<string, unknown>]));
    const merged = <K extends keyof typeof DEFAULT_SETTINGS>(k: K) => ({ ...DEFAULT_SETTINGS[k], ...(stored.get(k) ?? {}) }) as (typeof DEFAULT_SETTINGS)[K];
    const wa = merged("whatsapp_starter");
    const privacy = merged("privacy");
    const locales = merged("locales");
    return {
      contact: merged("contact"),
      whatsappStarterEn: wa.en,
      whatsappStarterAr: wa.ar,
      // English is always available; Arabic only once the business has approved it (see ARABIC launch rule).
      locales: {
        enabled: [...new Set(["en", ...locales.enabled.filter((l) => l !== "ar" || locales.arabicApproved)])] as Array<"en" | "ar">,
        default: locales.default === "ar" && !locales.arabicApproved ? ("en" as const) : locales.default,
      },
      privacyNoticeVersion: privacy.noticeVersion,
      seo: merged("seo"),
    };
  }

  async sitemap() {
    const pick = <T extends { slug: string; updatedAt: Date }>(rows: T[]) => rows.map((r) => ({ slug: r.slug, updatedAt: r.updatedAt.toISOString() }));
    const [p, b, c, f, pr] = await Promise.all([
      this.db.select({ slug: products.slug, updatedAt: products.updatedAt }).from(products).where(eq(products.status, "PUBLISHED")).orderBy(asc(products.id)),
      this.db.select({ slug: brands.slug, updatedAt: brands.updatedAt }).from(brands).where(eq(brands.status, "PUBLISHED")).orderBy(asc(brands.id)),
      this.categoryRows(false).then((rows) => rows.map((r) => ({ slug: r.slug, updatedAt: new Date() }))),
      this.db.select({ slug: furnitureCategories.slug, updatedAt: furnitureCategories.updatedAt }).from(furnitureCategories).where(eq(furnitureCategories.status, "PUBLISHED")).orderBy(asc(furnitureCategories.id)),
      this.db.select({ slug: projects.slug, updatedAt: projects.updatedAt }).from(projects).where(eq(projects.status, "PUBLISHED")).orderBy(asc(projects.id)),
    ]);
    return { products: pick(p), brands: pick(b), categories: pick(c), furniture: pick(f), projects: pick(pr) };
  }

  /** Persists the enquiry and its notification in one transaction; the email is sent after commit by the outbox worker. */
  async createContactEnquiry(input: { name: string; email?: string; phone?: string; message: string; privacyNoticeVersion: string }, normalizePhone: (s: string) => string | null) {
    const phone = input.phone ? normalizePhone(input.phone) : undefined;
    if (input.phone && !phone) return { invalidPhone: true as const };
    await this.db.transaction(async (tx) => {
      const [row] = await tx
        .insert(contactEnquiries)
        .values({ name: input.name, email: input.email ?? null, phone: phone ?? null, message: input.message, privacyNoticeVersion: input.privacyNoticeVersion })
        .returning({ id: contactEnquiries.id });
      await tx.insert(outboxEvents).values({
        topic: "contact.received",
        payload: { id: row!.id, name: input.name, email: input.email ?? null, phone: phone ?? null, message: input.message.slice(0, 2000) },
      });
    });
    return { invalidPhone: false as const };
  }
}
