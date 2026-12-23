import { createZodDto } from "nestjs-zod";
import { z } from "zod";
import { DIMENSION_UNITS } from "@albayan/validation";
import {
  adminPageQuery,
  nullableText,
  nullableUuid,
  publishStatusSchema,
  requiredText,
  seoShape,
  slugSchema,
  uuid,
  verificationSchema,
  updateOf,
  versionField,
} from "./admin.schemas";

void DIMENSION_UNITS;

const iso = z.string().datetime();
const pageMeta = { page: z.number().int(), pageSize: z.number().int(), total: z.number().int(), totalPages: z.number().int() };
const paged = <T extends z.ZodType>(item: T) => z.object({ items: z.array(item), ...pageMeta });


export class AdminPageQueryDto extends createZodDto(adminPageQuery) {}

// =============================== brands ===============================
const brandFields = {
  slug: slugSchema,
  profileGroup: z.number().int().min(0).max(999).nullable().optional(),
  nameEn: requiredText(200),
  nameAr: nullableText(200),
  descriptionEn: nullableText(4000),
  descriptionAr: nullableText(4000),
  logoMediaId: nullableUuid,
  manufacturerCatalogueUrl: z.preprocess((v) => (v === "" ? null : v), z.string().url().max(500).nullable().optional()),
  status: publishStatusSchema.default("DRAFT"),
  approvedClaimEn: nullableText(1000),
  approvedClaimAr: nullableText(1000),
  authorizationVerification: verificationSchema.default("PENDING"),
  internalNotes: nullableText(4000),
  sortOrder: z.number().int().min(0).max(100000).default(0),
  ...seoShape,
};
export const createBrandSchema = z.object(brandFields);
export const updateBrandSchema = updateOf(brandFields);
export class CreateBrandDto extends createZodDto(createBrandSchema) {}
export class UpdateBrandDto extends createZodDto(updateBrandSchema) {}

export const brandRecord = z.object({
  id: uuid, slug: z.string(), profileGroup: z.number().int().nullable(), nameEn: z.string(), nameAr: z.string().nullable(),
  descriptionEn: z.string().nullable(), descriptionAr: z.string().nullable(), logoMediaId: z.string().nullable(),
  manufacturerCatalogueUrl: z.string().nullable(), status: publishStatusSchema, approvedClaimEn: z.string().nullable(), approvedClaimAr: z.string().nullable(),
  authorizationVerification: verificationSchema, internalNotes: z.string().nullable(), sortOrder: z.number().int(),
  seoTitleEn: z.string().nullable(), seoTitleAr: z.string().nullable(), seoDescriptionEn: z.string().nullable(), seoDescriptionAr: z.string().nullable(),
  canonicalOverride: z.string().nullable(), ogImageMediaId: z.string().nullable(), createdAt: iso, updatedAt: iso, version: z.number().int(),
});
export class BrandRecordDto extends createZodDto(brandRecord) {}
export class BrandPageDto extends createZodDto(paged(brandRecord.extend({ productCount: z.number().int() }))) {}

// =============================== categories ===============================
const categoryFields = {
  parentId: nullableUuid,
  slug: slugSchema,
  nameEn: requiredText(200),
  nameAr: nullableText(200),
  descriptionEn: nullableText(4000),
  descriptionAr: nullableText(4000),
  imageMediaId: nullableUuid,
  status: publishStatusSchema.default("DRAFT"),
  sortOrder: z.number().int().min(0).max(100000).default(0),
  ...seoShape,
};
export class CreateCategoryDto extends createZodDto(z.object(categoryFields)) {}
export class UpdateCategoryDto extends createZodDto(updateOf(categoryFields)) {}
export const categoryRecord = z.object({
  id: uuid, parentId: z.string().nullable(), slug: z.string(), nameEn: z.string(), nameAr: z.string().nullable(), descriptionEn: z.string().nullable(),
  descriptionAr: z.string().nullable(), imageMediaId: z.string().nullable(), status: publishStatusSchema, sortOrder: z.number().int(),
  seoTitleEn: z.string().nullable(), seoTitleAr: z.string().nullable(), seoDescriptionEn: z.string().nullable(), seoDescriptionAr: z.string().nullable(),
  canonicalOverride: z.string().nullable(), ogImageMediaId: z.string().nullable(), createdAt: iso, updatedAt: iso, version: z.number().int(),
});
export class CategoryRecordDto extends createZodDto(categoryRecord) {}
export class CategoryPageDto extends createZodDto(paged(categoryRecord.extend({ productCount: z.number().int() }))) {}

// =============================== products ===============================
const specification = z.object({
  key: z.string().trim().min(1).max(60),
  labelEn: z.string().trim().min(1).max(120),
  labelAr: z.string().trim().max(120).nullable().optional(),
  value: z.string().trim().min(1).max(500),
  unit: z.string().trim().max(30).nullable().optional(),
});
const productFields = {
  slug: slugSchema.optional(),
  code: nullableText(100),
  brandId: nullableUuid,
  nameEn: requiredText(250),
  nameAr: nullableText(250),
  shortDescriptionEn: nullableText(500),
  shortDescriptionAr: nullableText(500),
  descriptionEn: nullableText(8000),
  descriptionAr: nullableText(8000),
  specifications: z.array(specification).max(60).default([]),
  status: publishStatusSchema.default("DRAFT"),
  verification: verificationSchema.default("PENDING"),
  featured: z.boolean().default(false),
  internalNotes: nullableText(4000),
  categoryIds: z.array(uuid).max(20).default([]),
  primaryCategoryId: nullableUuid,
  ...seoShape,
};
export class CreateProductDto extends createZodDto(z.object(productFields)) {}
export class UpdateProductDto extends createZodDto(updateOf(productFields)) {}

export const variantRecord = z.object({
  id: uuid, productId: uuid, itemCode: z.string().nullable(), labelEn: z.string(), labelAr: z.string().nullable(), packSize: z.string().nullable(),
  material: z.string().nullable(), capacity: z.string().nullable(), sterility: z.string().nullable(), closure: z.string().nullable(),
  compatibility: z.string().nullable(), attributes: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])), status: publishStatusSchema,
  verification: verificationSchema, sortOrder: z.number().int(), createdAt: iso, updatedAt: iso, version: z.number().int(),
});
const variantFields = {
  itemCode: nullableText(100),
  labelEn: requiredText(200),
  labelAr: nullableText(200),
  packSize: nullableText(100),
  material: nullableText(100),
  capacity: nullableText(100),
  sterility: nullableText(60),
  closure: nullableText(100),
  compatibility: nullableText(500),
  attributes: z.record(z.string().max(60), z.union([z.string().max(300), z.number(), z.boolean()])).default({}),
  status: publishStatusSchema.default("DRAFT"),
  verification: verificationSchema.default("PENDING"),
  sortOrder: z.number().int().min(0).max(10000).default(0),
};
export class CreateVariantDto extends createZodDto(z.object(variantFields)) {}
export class UpdateVariantDto extends createZodDto(updateOf(variantFields)) {}
export class VariantRecordDto extends createZodDto(variantRecord) {}

const documentFields = {
  type: z.enum(["DATA_SHEET", "CATALOGUE", "MANUAL", "CERTIFICATE", "OTHER"]).default("DATA_SHEET"),
  titleEn: requiredText(200),
  titleAr: nullableText(200),
  mediaId: nullableUuid,
  externalUrl: z.preprocess((v) => (v === "" ? null : v), z.string().url().max(500).nullable().optional()),
  documentDate: z.preprocess((v) => (v === "" ? null : v), z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional()),
  verification: verificationSchema.default("PENDING"),
};
export class CreateDocumentDto extends createZodDto(z.object(documentFields).refine((d) => d.mediaId || d.externalUrl, { message: "Provide a file or an external URL.", path: ["externalUrl"] })) {}
export class UpdateDocumentDto extends createZodDto(z.object(documentFields).partial()) {}
export const documentRecord = z.object({
  id: uuid, productId: uuid, type: z.string(), titleEn: z.string(), titleAr: z.string().nullable(), mediaId: z.string().nullable(),
  externalUrl: z.string().nullable(), documentDate: z.string().nullable(), verification: verificationSchema, createdAt: iso,
});
export class DocumentRecordDto extends createZodDto(documentRecord) {}

export class SetProductMediaDto extends createZodDto(
  z.object({
    items: z.array(z.object({ mediaId: uuid, isPrimary: z.boolean().default(false), sortOrder: z.number().int().min(0).default(0) })).max(30),
    version: versionField,
  }),
) {}

export const productRecord = z.object({
  id: uuid, slug: z.string(), code: z.string().nullable(), brandId: z.string().nullable(), nameEn: z.string(), nameAr: z.string().nullable(),
  shortDescriptionEn: z.string().nullable(), shortDescriptionAr: z.string().nullable(), descriptionEn: z.string().nullable(), descriptionAr: z.string().nullable(),
  specifications: z.array(specification), status: publishStatusSchema, verification: verificationSchema, featured: z.boolean(), internalNotes: z.string().nullable(),
  publishedAt: iso.nullable(), seoTitleEn: z.string().nullable(), seoTitleAr: z.string().nullable(), seoDescriptionEn: z.string().nullable(), seoDescriptionAr: z.string().nullable(),
  canonicalOverride: z.string().nullable(), ogImageMediaId: z.string().nullable(), createdAt: iso, updatedAt: iso, version: z.number().int(),
});
export const adminMediaRef = z.object({ id: uuid, filename: z.string(), url: z.string().nullable(), altEn: z.string().nullable(), altAr: z.string().nullable(), isPrimary: z.boolean(), sortOrder: z.number().int() });
export class ProductDetailAdminDto extends createZodDto(
  productRecord.extend({
    categoryIds: z.array(uuid), primaryCategoryId: z.string().nullable(), variants: z.array(variantRecord), documents: z.array(documentRecord), media: z.array(adminMediaRef),
  }),
) {}
export class ProductSavedDto extends createZodDto(productRecord.extend({ categoryIds: z.array(uuid) })) {}

export const productListQuerySchema = adminPageQuery.extend({
  brandId: uuid.optional(),
  categoryId: uuid.optional(),
  featured: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
  missingTranslation: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
  missingMedia: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
  verification: verificationSchema.optional(),
});
export class AdminProductListQueryDto extends createZodDto(productListQuerySchema) {}
export class ProductPageDto extends createZodDto(
  paged(
    z.object({
      id: uuid, slug: z.string(), code: z.string().nullable(), nameEn: z.string(), nameAr: z.string().nullable(), status: publishStatusSchema,
      verification: verificationSchema, featured: z.boolean(), brandName: z.string().nullable(), variantCount: z.number().int(), hasMedia: z.boolean(),
      hasArabic: z.boolean(), updatedAt: iso, version: z.number().int(),
    }),
  ),
) {}

// =============================== furniture categories ===============================
const furnitureFields = {
  slug: slugSchema,
  kind: z.enum(["LABORATORY", "EDUCATION", "OFFICE", "KITCHEN", "HOME", "INTERIOR_DOORS", "PARTITIONS"]),
  nameEn: requiredText(200),
  nameAr: nullableText(200),
  summaryEn: nullableText(2000),
  summaryAr: nullableText(2000),
  contentEn: z.record(z.string(), z.unknown()).default({}),
  contentAr: z.record(z.string(), z.unknown()).default({}),
  imageMediaId: nullableUuid,
  status: publishStatusSchema.default("DRAFT"),
  sortOrder: z.number().int().min(0).max(100000).default(0),
  ...seoShape,
};
export class CreateFurnitureDto extends createZodDto(z.object(furnitureFields)) {}
export class UpdateFurnitureDto extends createZodDto(updateOf(furnitureFields)) {}
export const furnitureRecord = z.object({
  id: uuid, slug: z.string(), kind: z.string(), nameEn: z.string(), nameAr: z.string().nullable(), summaryEn: z.string().nullable(), summaryAr: z.string().nullable(),
  contentEn: z.record(z.string(), z.unknown()), contentAr: z.record(z.string(), z.unknown()), imageMediaId: z.string().nullable(), status: publishStatusSchema,
  sortOrder: z.number().int(), seoTitleEn: z.string().nullable(), seoTitleAr: z.string().nullable(), seoDescriptionEn: z.string().nullable(),
  seoDescriptionAr: z.string().nullable(), canonicalOverride: z.string().nullable(), ogImageMediaId: z.string().nullable(), createdAt: iso, updatedAt: iso, version: z.number().int(),
});
export class FurnitureRecordDto extends createZodDto(furnitureRecord) {}
export class FurniturePageDto extends createZodDto(paged(furnitureRecord)) {}

// =============================== projects ===============================
const projectFields = {
  slug: slugSchema.optional(),
  furnitureCategoryId: nullableUuid,
  titleEn: requiredText(250),
  titleAr: nullableText(250),
  city: nullableText(100),
  roomType: nullableText(120),
  kind: z.enum(["CONCEPT", "COMPLETED"]).default("CONCEPT"),
  requirementSummaryEn: nullableText(4000),
  requirementSummaryAr: nullableText(4000),
  scopeEn: nullableText(4000),
  scopeAr: nullableText(4000),
  materialsEn: nullableText(2000),
  materialsAr: nullableText(2000),
  completedOn: z.preprocess((v) => (v === "" ? null : v), z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional()),
  status: publishStatusSchema.default("DRAFT"),
  publicationPermission: verificationSchema.default("PENDING"),
  internalNotes: nullableText(4000),
  ...seoShape,
};
export class CreateProjectDto extends createZodDto(z.object(projectFields)) {}
export class UpdateProjectDto extends createZodDto(updateOf(projectFields)) {}
export class SetProjectMediaDto extends createZodDto(
  z.object({
    items: z.array(z.object({ mediaId: uuid, role: z.enum(["FINISHED", "DRAWING", "DETAIL", "BEFORE"]).default("FINISHED"), sortOrder: z.number().int().min(0).default(0) })).max(60),
    version: versionField,
  }),
) {}
export const projectRecord = z.object({
  id: uuid, slug: z.string(), furnitureCategoryId: z.string().nullable(), titleEn: z.string(), titleAr: z.string().nullable(), city: z.string().nullable(),
  roomType: z.string().nullable(), kind: z.enum(["CONCEPT", "COMPLETED"]), requirementSummaryEn: z.string().nullable(), requirementSummaryAr: z.string().nullable(),
  scopeEn: z.string().nullable(), scopeAr: z.string().nullable(), materialsEn: z.string().nullable(), materialsAr: z.string().nullable(), completedOn: z.string().nullable(),
  status: publishStatusSchema, publicationPermission: verificationSchema, internalNotes: z.string().nullable(), publishedAt: iso.nullable(),
  seoTitleEn: z.string().nullable(), seoTitleAr: z.string().nullable(), seoDescriptionEn: z.string().nullable(), seoDescriptionAr: z.string().nullable(),
  canonicalOverride: z.string().nullable(), ogImageMediaId: z.string().nullable(), createdAt: iso, updatedAt: iso, version: z.number().int(),
});
export class ProjectRecordDto extends createZodDto(projectRecord) {}
export class ProjectDetailAdminDto extends createZodDto(
  projectRecord.extend({ media: z.array(z.object({ id: uuid, filename: z.string(), url: z.string().nullable(), altEn: z.string().nullable(), altAr: z.string().nullable(), role: z.string(), sortOrder: z.number().int() })) }),
) {}
export class ProjectPageDto extends createZodDto(paged(projectRecord)) {}

// =============================== media ===============================
export const mediaRecord = z.object({
  id: uuid, storageKey: z.string(), visibility: z.enum(["PUBLIC", "PRIVATE"]), mimeType: z.string(), sizeBytes: z.number().int(), originalFilename: z.string(),
  altEn: z.string().nullable(), altAr: z.string().nullable(), width: z.number().int().nullable(), height: z.number().int().nullable(), url: z.string().nullable(), createdAt: iso,
});
export class MediaRecordDto extends createZodDto(mediaRecord) {}
export class MediaPageDto extends createZodDto(paged(mediaRecord)) {}
export class UpdateMediaDto extends createZodDto(z.object({ altEn: nullableText(300), altAr: nullableText(300), width: z.number().int().positive().max(20000).nullable().optional(), height: z.number().int().positive().max(20000).nullable().optional() })) {}
export class MediaUsageDto extends createZodDto(z.object({ id: uuid, inUse: z.boolean(), usages: z.array(z.object({ type: z.string(), id: z.string(), label: z.string() })) })) {}
export const mediaQuery = adminPageQuery.omit({ status: true }).extend({ visibility: z.enum(["PUBLIC", "PRIVATE"]).optional() });
export class MediaQueryDto extends createZodDto(mediaQuery) {}

// =============================== content & settings ===============================
export class UpsertContentDto extends createZodDto(
  z.object({
    contentEn: z.record(z.string(), z.unknown()),
    contentAr: z.record(z.string(), z.unknown()).default({}),
    status: publishStatusSchema,
    /** Omit when creating a new block; required for every update. */
    version: versionField.optional(),
  }),
) {}
export const contentRecord = z.object({ key: z.string(), contentEn: z.record(z.string(), z.unknown()), contentAr: z.record(z.string(), z.unknown()), status: publishStatusSchema, updatedAt: iso, version: z.number().int() });
export class ContentRecordDto extends createZodDto(contentRecord) {}
export class ContentListDto extends createZodDto(z.object({ items: z.array(contentRecord) })) {}

export class UpdateSettingDto extends createZodDto(z.object({ value: z.unknown(), version: versionField.optional() })) {}
export const settingRecord = z.object({ key: z.string(), value: z.unknown(), updatedAt: iso.nullable(), version: z.number().int().nullable() });
export class SettingRecordDto extends createZodDto(settingRecord) {}
export class SettingListDto extends createZodDto(z.object({ items: z.array(settingRecord) })) {}

// =============================== users, roles, audit, dashboard ===============================
const emailField = z.string().trim().toLowerCase().email().max(254);
export class CreateAdminUserDto extends createZodDto(z.object({ email: emailField, name: requiredText(120), password: z.string().min(12).max(128), roleKeys: z.array(z.string().min(1).max(60)).min(1).max(10) })) {}
export class UpdateAdminUserDto extends createZodDto(
  z.object({
    name: requiredText(120).optional(),
    status: z.enum(["ACTIVE", "DISABLED"]).optional(),
    roleKeys: z.array(z.string().min(1).max(60)).min(1).max(10).optional(),
    newPassword: z.string().min(12).max(128).optional(),
    version: versionField,
  }),
) {}
export const userRecord = z.object({ id: uuid, email: z.string(), name: z.string(), status: z.enum(["ACTIVE", "DISABLED"]), roles: z.array(z.string()), lastLoginAt: iso.nullable(), createdAt: iso, version: z.number().int() });
export class UserRecordDto extends createZodDto(userRecord) {}
export class UserPageDto extends createZodDto(paged(userRecord)) {}
export class UserQueryDto extends createZodDto(adminPageQuery.omit({ status: true })) {}

export const roleRecord = z.object({ id: uuid, key: z.string(), name: z.string(), description: z.string().nullable(), isSystem: z.boolean(), permissions: z.array(z.string()), version: z.number().int() });
export class RoleRecordDto extends createZodDto(roleRecord) {}
export class RoleListDto extends createZodDto(z.object({ items: z.array(roleRecord), allPermissions: z.array(z.object({ key: z.string(), description: z.string() })) })) {}
export class UpdateRolePermissionsDto extends createZodDto(z.object({ permissions: z.array(z.string()).max(60), version: versionField })) {}

export const auditQuery = z.object({
  cursor: z.string().min(1).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  entityType: z.string().trim().max(60).optional(),
  action: z.string().trim().max(80).optional(),
  actorId: uuid.optional(),
});
export class AuditQueryDto extends createZodDto(auditQuery) {}
export class AuditListDto extends createZodDto(
  z.object({
    items: z.array(z.object({ id: z.string(), actorId: z.string().nullable(), actorName: z.string().nullable(), action: z.string(), entityType: z.string(), entityId: z.string().nullable(), summary: z.record(z.string(), z.unknown()).nullable(), createdAt: iso })),
    nextCursor: z.string().nullable(),
    hasMore: z.boolean(),
  }),
) {}

export class DashboardDto extends createZodDto(
  z.object({
    rfqs: z
      .object({
        today: z.number().int(),
        thisWeek: z.number().int(),
        byStatus: z.record(z.string(), z.number()),
        byType: z.record(z.string(), z.number()),
        topRequested: z.array(z.object({ name: z.string(), code: z.string().nullable(), count: z.number().int() })),
      })
      .nullable(),
    catalogue: z
      .object({ productsPublished: z.number().int(), productsDraft: z.number().int(), missingArabic: z.number().int(), missingMedia: z.number().int(), unverified: z.number().int() })
      .nullable(),
  }),
) {}

export class OkDto extends createZodDto(z.object({ ok: z.literal(true) })) {}
