import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  uniqueIndex,
  uuid,
  bigint,
} from "drizzle-orm/pg-core";
import {
  documentType,
  furnitureKind,
  mediaVisibility,
  projectKind,
  projectMediaRole,
  publishStatus,
  uploadStatus,
  verificationStatus,
} from "./enums";
import { adminUsers } from "./identity";
import { createdAt, id, tstz, updatedAt, version } from "./_shared";

/** Binary content lives in object storage; PostgreSQL keeps only the object key + metadata. */
export const mediaAssets = pgTable(
  "media_assets",
  {
    id: id(),
    storageKey: text("storage_key").notNull().unique(),
    bucket: text("bucket").notNull(),
    visibility: mediaVisibility("visibility").notNull(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
    checksumSha256: text("checksum_sha256"),
    originalFilename: text("original_filename").notNull(),
    altEn: text("alt_en"),
    altAr: text("alt_ar"),
    width: integer("width"),
    height: integer("height"),
    createdBy: uuid("created_by").references(() => adminUsers.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [
    check("media_assets_size_positive", sql`${t.sizeBytes} > 0`),
    index("media_assets_created_idx").on(t.createdAt.desc(), t.id.desc()),
  ],
);

/**
 * Upload lifecycle: PENDING (presigned issued) -> FINALIZED (object verified) -> ATTACHED (linked to an RFQ/content)
 * or EXPIRED. Anonymous ownership is proven with a server-issued secret whose hash is stored here.
 */
export const uploadIntents = pgTable(
  "upload_intents",
  {
    id: id(),
    storageKey: text("storage_key").notNull().unique(),
    purpose: text("purpose").notNull(),
    declaredMimeType: text("declared_mime_type").notNull(),
    declaredSizeBytes: bigint("declared_size_bytes", { mode: "number" }).notNull(),
    declaredFilename: text("declared_filename").notNull(),
    visibility: mediaVisibility("visibility").notNull(),
    status: uploadStatus("status").notNull().default("PENDING"),
    ownerSecretHash: text("owner_secret_hash").notNull(),
    adminUserId: uuid("admin_user_id").references(() => adminUsers.id, { onDelete: "cascade" }),
    mediaAssetId: uuid("media_asset_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    expiresAt: tstz("expires_at").notNull(),
    finalizedAt: tstz("finalized_at"),
    createdAt: createdAt(),
  },
  (t) => [
    check("upload_intents_size_positive", sql`${t.declaredSizeBytes} > 0`),
    index("upload_intents_status_expires_idx").on(t.status, t.expiresAt),
  ],
);

const seoColumns = {
  seoTitleEn: text("seo_title_en"),
  seoTitleAr: text("seo_title_ar"),
  seoDescriptionEn: text("seo_description_en"),
  seoDescriptionAr: text("seo_description_ar"),
  canonicalOverride: text("canonical_override"),
  ogImageMediaId: uuid("og_image_media_id").references(() => mediaAssets.id, { onDelete: "set null" }),
};

export const brands = pgTable(
  "brands",
  {
    id: id(),
    slug: text("slug").notNull().unique(),
    /** Position in the supplied company profile (groups 01–17) for internal cross-reference. */
    profileGroup: integer("profile_group"),
    nameEn: text("name_en").notNull(),
    nameAr: text("name_ar"),
    descriptionEn: text("description_en"),
    descriptionAr: text("description_ar"),
    logoMediaId: uuid("logo_media_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    manufacturerCatalogueUrl: text("manufacturer_catalogue_url"),
    status: publishStatus("status").notNull().default("DRAFT"),
    /** Only an approved, documented claim may be shown publicly. Never infer authorization. */
    approvedClaimEn: text("approved_claim_en"),
    approvedClaimAr: text("approved_claim_ar"),
    authorizationVerification: verificationStatus("authorization_verification").notNull().default("PENDING"),
    internalNotes: text("internal_notes"),
    sortOrder: integer("sort_order").notNull().default(0),
    ...seoColumns,
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    version: version(),
  },
  (t) => [
    check("brands_slug_format", sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    index("brands_status_sort_idx").on(t.status, t.sortOrder, t.id),
  ],
);

export const categories = pgTable(
  "categories",
  {
    id: id(),
    parentId: uuid("parent_id"),
    slug: text("slug").notNull().unique(),
    nameEn: text("name_en").notNull(),
    nameAr: text("name_ar"),
    descriptionEn: text("description_en"),
    descriptionAr: text("description_ar"),
    imageMediaId: uuid("image_media_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    status: publishStatus("status").notNull().default("DRAFT"),
    sortOrder: integer("sort_order").notNull().default(0),
    ...seoColumns,
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    version: version(),
  },
  (t) => [
    foreignKey({ columns: [t.parentId], foreignColumns: [t.id], name: "categories_parent_fk" }).onDelete("restrict"),
    check("categories_no_self_parent", sql`${t.parentId} is null or ${t.parentId} <> ${t.id}`),
    check("categories_slug_format", sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    index("categories_parent_idx").on(t.parentId, t.sortOrder, t.id),
    index("categories_status_sort_idx").on(t.status, t.sortOrder, t.id),
  ],
);

export const products = pgTable(
  "products",
  {
    id: id(),
    slug: text("slug").notNull().unique(),
    code: text("code"),
    brandId: uuid("brand_id").references(() => brands.id, { onDelete: "restrict" }),
    nameEn: text("name_en").notNull(),
    nameAr: text("name_ar"),
    shortDescriptionEn: text("short_description_en"),
    shortDescriptionAr: text("short_description_ar"),
    descriptionEn: text("description_en"),
    descriptionAr: text("description_ar"),
    /** Validated key/value specification rows: [{ key, labelEn, labelAr?, value, unit? }]. */
    specifications: jsonb("specifications").$type<ProductSpecification[]>().notNull().default(sql`'[]'::jsonb`),
    status: publishStatus("status").notNull().default("DRAFT"),
    /** Product facts (codes, packs, compatibility…) must be VERIFIED before a product can be PUBLISHED. */
    verification: verificationStatus("verification").notNull().default("PENDING"),
    featured: boolean("featured").notNull().default(false),
    internalNotes: text("internal_notes"),
    /** Maintained by albayan_refresh_product_search(); never written by the application directly. */
    searchText: text("search_text").notNull().default(""),
    publishedAt: tstz("published_at"),
    ...seoColumns,
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    version: version(),
  },
  (t) => [
    check("products_slug_format", sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    check(
      "products_published_requires_verified",
      sql`${t.status} <> 'PUBLISHED' or ${t.verification} = 'VERIFIED'`,
    ),
    uniqueIndex("products_code_lower_uq").on(sql`lower(${t.code})`).where(sql`${t.code} is not null`),
    index("products_status_brand_idx").on(t.status, t.brandId, t.id),
    index("products_status_created_idx").on(t.status, t.createdAt.desc(), t.id.desc()),
    index("products_search_trgm_idx").using("gin", sql`${t.searchText} gin_trgm_ops`),
  ],
);

export type ProductSpecification = {
  key: string;
  labelEn: string;
  labelAr?: string | null;
  value: string;
  unit?: string | null;
};

export const productCategories = pgTable(
  "product_categories",
  {
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    isPrimary: boolean("is_primary").notNull().default(false),
  },
  (t) => [
    primaryKey({ columns: [t.productId, t.categoryId] }),
    index("product_categories_category_idx").on(t.categoryId, t.productId),
    // At most one primary category per product.
    uniqueIndex("product_categories_one_primary_uq").on(t.productId).where(sql`${t.isPrimary}`),
  ],
);

export const productVariants = pgTable(
  "product_variants",
  {
    id: id(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    itemCode: text("item_code"),
    labelEn: text("label_en").notNull(),
    labelAr: text("label_ar"),
    packSize: text("pack_size"),
    material: text("material"),
    capacity: text("capacity"),
    sterility: text("sterility"),
    closure: text("closure"),
    compatibility: text("compatibility"),
    attributes: jsonb("attributes").$type<Record<string, string | number | boolean>>().notNull().default(sql`'{}'::jsonb`),
    status: publishStatus("status").notNull().default("DRAFT"),
    verification: verificationStatus("verification").notNull().default("PENDING"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    version: version(),
  },
  (t) => [
    check(
      "product_variants_published_requires_verified",
      sql`${t.status} <> 'PUBLISHED' or ${t.verification} = 'VERIFIED'`,
    ),
    uniqueIndex("product_variants_item_code_lower_uq").on(sql`lower(${t.itemCode})`).where(sql`${t.itemCode} is not null`),
    index("product_variants_product_idx").on(t.productId, t.sortOrder, t.id),
  ],
);

export const productMedia = pgTable(
  "product_media",
  {
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    mediaId: uuid("media_id")
      .notNull()
      .references(() => mediaAssets.id, { onDelete: "restrict" }),
    sortOrder: integer("sort_order").notNull().default(0),
    isPrimary: boolean("is_primary").notNull().default(false),
  },
  (t) => [
    primaryKey({ columns: [t.productId, t.mediaId] }),
    index("product_media_media_idx").on(t.mediaId),
    uniqueIndex("product_media_one_primary_uq").on(t.productId).where(sql`${t.isPrimary}`),
  ],
);

export const productDocuments = pgTable(
  "product_documents",
  {
    id: id(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    type: documentType("type").notNull().default("DATA_SHEET"),
    titleEn: text("title_en").notNull(),
    titleAr: text("title_ar"),
    mediaId: uuid("media_id").references(() => mediaAssets.id, { onDelete: "restrict" }),
    externalUrl: text("external_url"),
    /** Documents are not claimed current unless verified. */
    documentDate: date("document_date"),
    verification: verificationStatus("verification").notNull().default("PENDING"),
    createdAt: createdAt(),
  },
  (t) => [
    check("product_documents_has_source", sql`${t.mediaId} is not null or ${t.externalUrl} is not null`),
    index("product_documents_product_idx").on(t.productId),
  ],
);

export const furnitureCategories = pgTable(
  "furniture_categories",
  {
    id: id(),
    slug: text("slug").notNull().unique(),
    kind: furnitureKind("kind").notNull(),
    nameEn: text("name_en").notNull(),
    nameAr: text("name_ar"),
    summaryEn: text("summary_en"),
    summaryAr: text("summary_ar"),
    /** Structured landing content (options to illustrate, planning questions…) per locale. */
    contentEn: jsonb("content_en").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
    contentAr: jsonb("content_ar").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
    imageMediaId: uuid("image_media_id").references(() => mediaAssets.id, { onDelete: "set null" }),
    status: publishStatus("status").notNull().default("DRAFT"),
    sortOrder: integer("sort_order").notNull().default(0),
    ...seoColumns,
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    version: version(),
  },
  (t) => [
    check("furniture_categories_slug_format", sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    index("furniture_categories_status_sort_idx").on(t.status, t.sortOrder, t.id),
  ],
);

export const projects = pgTable(
  "projects",
  {
    id: id(),
    slug: text("slug").notNull().unique(),
    furnitureCategoryId: uuid("furniture_category_id").references(() => furnitureCategories.id, {
      onDelete: "restrict",
    }),
    titleEn: text("title_en").notNull(),
    titleAr: text("title_ar"),
    city: text("city"),
    roomType: text("room_type"),
    kind: projectKind("kind").notNull().default("CONCEPT"),
    requirementSummaryEn: text("requirement_summary_en"),
    requirementSummaryAr: text("requirement_summary_ar"),
    scopeEn: text("scope_en"),
    scopeAr: text("scope_ar"),
    materialsEn: text("materials_en"),
    materialsAr: text("materials_ar"),
    completedOn: date("completed_on"),
    status: publishStatus("status").notNull().default("DRAFT"),
    /** Real work may only be published after the customer/company has permitted it. */
    publicationPermission: verificationStatus("publication_permission").notNull().default("PENDING"),
    internalNotes: text("internal_notes"),
    publishedAt: tstz("published_at"),
    ...seoColumns,
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    version: version(),
  },
  (t) => [
    check("projects_slug_format", sql`${t.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
    check(
      "projects_published_requires_permission",
      sql`${t.status} <> 'PUBLISHED' or ${t.publicationPermission} = 'VERIFIED'`,
    ),
    index("projects_status_created_idx").on(t.status, t.createdAt.desc(), t.id.desc()),
    index("projects_category_idx").on(t.furnitureCategoryId, t.status),
  ],
);

export const projectMedia = pgTable(
  "project_media",
  {
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    mediaId: uuid("media_id")
      .notNull()
      .references(() => mediaAssets.id, { onDelete: "restrict" }),
    role: projectMediaRole("role").notNull().default("FINISHED"),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.mediaId] }), index("project_media_media_idx").on(t.mediaId)],
);

/** Typed key/value settings (sales email, WhatsApp, enabled locales…). */
export const siteSettings = pgTable("site_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<unknown>().notNull(),
  updatedBy: uuid("updated_by").references(() => adminUsers.id, { onDelete: "set null" }),
  updatedAt: updatedAt(),
  version: version(),
});

/** Editable page copy blocks (homepage headline, about, vision, mission…), bilingual. */
export const contentBlocks = pgTable(
  "content_blocks",
  {
    key: text("key").primaryKey(),
    contentEn: jsonb("content_en").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
    contentAr: jsonb("content_ar").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
    status: publishStatus("status").notNull().default("DRAFT"),
    updatedBy: uuid("updated_by").references(() => adminUsers.id, { onDelete: "set null" }),
    updatedAt: updatedAt(),
    version: version(),
  },
  (t) => [check("content_blocks_key_format", sql`${t.key} ~ '^[a-z0-9]+([._-][a-z0-9]+)*$'`)],
);
