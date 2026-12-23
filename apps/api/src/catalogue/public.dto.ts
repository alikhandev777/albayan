import { createZodDto } from "nestjs-zod";
import { z } from "zod";

const publishedImage = z.object({
  url: z.string(),
  altEn: z.string().nullable(),
  altAr: z.string().nullable(),
  width: z.number().int().nullable(),
  height: z.number().int().nullable(),
});

const seo = z.object({
  seoTitleEn: z.string().nullable(),
  seoTitleAr: z.string().nullable(),
  seoDescriptionEn: z.string().nullable(),
  seoDescriptionAr: z.string().nullable(),
  canonicalOverride: z.string().nullable(),
});

const brandRef = z.object({ slug: z.string(), nameEn: z.string(), nameAr: z.string().nullable() });
const categoryRef = z.object({ slug: z.string(), nameEn: z.string(), nameAr: z.string().nullable() });

export const productListItemSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  code: z.string().nullable(),
  nameEn: z.string(),
  nameAr: z.string().nullable(),
  shortDescriptionEn: z.string().nullable(),
  shortDescriptionAr: z.string().nullable(),
  brand: brandRef.nullable(),
  categories: z.array(categoryRef),
  image: publishedImage.nullable(),
  variantCount: z.number().int(),
  featured: z.boolean(),
});

const pageMeta = { page: z.number().int(), pageSize: z.number().int(), total: z.number().int(), totalPages: z.number().int() };

export class ProductListResponseDto extends createZodDto(z.object({ items: z.array(productListItemSchema), ...pageMeta })) {}

export const productListQuerySchema = z.object({
  q: z.string().trim().min(1).max(100).optional(),
  brand: z.string().trim().max(120).optional(),
  category: z.string().trim().max(120).optional(),
  sterility: z.string().trim().max(60).optional(),
  material: z.string().trim().max(60).optional(),
  featured: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(60).default(24),
});
export class ProductListQueryDto extends createZodDto(productListQuerySchema) {}

const facetValue = z.object({ value: z.string(), label: z.string(), count: z.number().int() });
export class ProductFacetsDto extends createZodDto(
  z.object({
    brands: z.array(z.object({ slug: z.string(), nameEn: z.string(), nameAr: z.string().nullable(), count: z.number().int() })),
    categories: z.array(z.object({ slug: z.string(), nameEn: z.string(), nameAr: z.string().nullable(), count: z.number().int() })),
    sterility: z.array(facetValue),
    material: z.array(facetValue),
  }),
) {}

export class ProductDetailDto extends createZodDto(
  productListItemSchema
    .extend({
      descriptionEn: z.string().nullable(),
      descriptionAr: z.string().nullable(),
      specifications: z.array(
        z.object({ key: z.string(), labelEn: z.string(), labelAr: z.string().nullable().optional(), value: z.string(), unit: z.string().nullable().optional() }),
      ),
      variants: z.array(
        z.object({
          id: z.string().uuid(),
          itemCode: z.string().nullable(),
          labelEn: z.string(),
          labelAr: z.string().nullable(),
          packSize: z.string().nullable(),
          material: z.string().nullable(),
          capacity: z.string().nullable(),
          sterility: z.string().nullable(),
          closure: z.string().nullable(),
          compatibility: z.string().nullable(),
          attributes: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])),
        }),
      ),
      images: z.array(publishedImage),
      documents: z.array(
        z.object({
          id: z.string().uuid(),
          type: z.enum(["DATA_SHEET", "CATALOGUE", "MANUAL", "CERTIFICATE", "OTHER"]),
          titleEn: z.string(),
          titleAr: z.string().nullable(),
          url: z.string(),
          documentDate: z.string().nullable(),
        }),
      ),
      updatedAt: z.string().datetime(),
    })
    .extend(seo.shape),
) {}

const brandListItem = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  nameEn: z.string(),
  nameAr: z.string().nullable(),
  descriptionEn: z.string().nullable(),
  descriptionAr: z.string().nullable(),
  logo: publishedImage.nullable(),
  productCount: z.number().int(),
});
export class BrandListDto extends createZodDto(z.object({ items: z.array(brandListItem) })) {}
export class BrandDetailDto extends createZodDto(
  brandListItem
    .extend({
      manufacturerCatalogueUrl: z.string().nullable(),
      /** Only a documented, approved claim is ever exposed. */
      approvedClaimEn: z.string().nullable(),
      approvedClaimAr: z.string().nullable(),
      categories: z.array(categoryRef),
      updatedAt: z.string().datetime(),
    })
    .extend(seo.shape),
) {}

const categoryItem = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  parentSlug: z.string().nullable(),
  nameEn: z.string(),
  nameAr: z.string().nullable(),
  descriptionEn: z.string().nullable(),
  descriptionAr: z.string().nullable(),
  image: publishedImage.nullable(),
  productCount: z.number().int(),
});
export const categoryListQuerySchema = z.object({
  includeEmpty: z.enum(["true", "false"]).transform((v) => v === "true").default(false),
});
export class CategoryListQueryDto extends createZodDto(categoryListQuerySchema) {}
export class CategoryListDto extends createZodDto(z.object({ items: z.array(categoryItem) })) {}
export class CategoryDetailDto extends createZodDto(
  categoryItem.extend({ children: z.array(categoryItem), ancestors: z.array(categoryRef), updatedAt: z.string().datetime() }).extend(seo.shape),
) {}

const furnitureItem = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  kind: z.enum(["LABORATORY", "EDUCATION", "OFFICE", "KITCHEN", "HOME", "INTERIOR_DOORS", "PARTITIONS"]),
  nameEn: z.string(),
  nameAr: z.string().nullable(),
  summaryEn: z.string().nullable(),
  summaryAr: z.string().nullable(),
  image: publishedImage.nullable(),
});
export class FurnitureListDto extends createZodDto(z.object({ items: z.array(furnitureItem) })) {}
export class FurnitureDetailDto extends createZodDto(
  furnitureItem
    .extend({ contentEn: z.record(z.string(), z.unknown()), contentAr: z.record(z.string(), z.unknown()), updatedAt: z.string().datetime() })
    .extend(seo.shape),
) {}

const projectItem = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  titleEn: z.string(),
  titleAr: z.string().nullable(),
  city: z.string().nullable(),
  roomType: z.string().nullable(),
  kind: z.enum(["CONCEPT", "COMPLETED"]),
  furnitureCategory: z.object({ slug: z.string(), nameEn: z.string(), nameAr: z.string().nullable() }).nullable(),
  image: publishedImage.nullable(),
});
export const projectListQuerySchema = z.object({
  category: z.string().trim().max(120).optional(),
  kind: z.enum(["CONCEPT", "COMPLETED"]).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(60).default(12),
});
export class ProjectListQueryDto extends createZodDto(projectListQuerySchema) {}
export class ProjectListDto extends createZodDto(z.object({ items: z.array(projectItem), ...pageMeta })) {}
export class ProjectDetailDto extends createZodDto(
  projectItem
    .extend({
      requirementSummaryEn: z.string().nullable(),
      requirementSummaryAr: z.string().nullable(),
      scopeEn: z.string().nullable(),
      scopeAr: z.string().nullable(),
      materialsEn: z.string().nullable(),
      materialsAr: z.string().nullable(),
      completedOn: z.string().nullable(),
      media: z.array(publishedImage.extend({ role: z.enum(["FINISHED", "DRAWING", "DETAIL", "BEFORE"]) })),
      updatedAt: z.string().datetime(),
    })
    .extend(seo.shape),
) {}

export const contentQuerySchema = z.object({
  keys: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .transform((s) => s.split(",").map((k) => k.trim()).filter(Boolean))
    .pipe(z.array(z.string().regex(/^[a-z0-9]+([._-][a-z0-9]+)*$/)).min(1).max(40)),
});
export class ContentQueryDto extends createZodDto(contentQuerySchema) {}
export class ContentResponseDto extends createZodDto(
  z.object({ blocks: z.record(z.string(), z.object({ en: z.record(z.string(), z.unknown()), ar: z.record(z.string(), z.unknown()) })) }),
) {}

export class PublicSettingsDto extends createZodDto(
  z.object({
    contact: z.object({
      companyNameEn: z.string(),
      companyNameAr: z.string().nullable(),
      phone: z.string(),
      whatsapp: z.string(),
      email: z.string(),
      website: z.string(),
      addressEn: z.string(),
      addressAr: z.string().nullable(),
      contactPerson: z.string().nullable(),
      mapUrl: z.string().nullable(),
      businessHoursEn: z.string().nullable(),
    }),
    whatsappStarterEn: z.string(),
    whatsappStarterAr: z.string().nullable(),
    /** Arabic is only switchable once the business has approved the reviewed content. */
    locales: z.object({ enabled: z.array(z.enum(["en", "ar"])), default: z.enum(["en", "ar"]) }),
    privacyNoticeVersion: z.string(),
    seo: z.object({ siteNameEn: z.string(), siteNameAr: z.string().nullable(), defaultDescriptionEn: z.string(), defaultDescriptionAr: z.string().nullable(), defaultOgImageUrl: z.string().nullable() }),
  }),
) {}

export class SitemapDto extends createZodDto(
  z.object({
    products: z.array(z.object({ slug: z.string(), updatedAt: z.string().datetime() })),
    brands: z.array(z.object({ slug: z.string(), updatedAt: z.string().datetime() })),
    categories: z.array(z.object({ slug: z.string(), updatedAt: z.string().datetime() })),
    furniture: z.array(z.object({ slug: z.string(), updatedAt: z.string().datetime() })),
    projects: z.array(z.object({ slug: z.string(), updatedAt: z.string().datetime() })),
  }),
) {}

export const contactEnquirySchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    email: z.preprocess((v) => (v === "" ? undefined : v), z.string().trim().email().max(254).transform((v) => v.toLowerCase()).optional()),
    phone: z.preprocess((v) => (v === "" ? undefined : v), z.string().trim().max(40).optional()),
    message: z.string().trim().min(5).max(4000),
    privacyAccepted: z.literal(true),
    privacyNoticeVersion: z.string().trim().min(1).max(40),
  })
  .superRefine((v, ctx) => {
    if (!v.email && !v.phone) ctx.addIssue({ code: "custom", path: ["phone"], message: "Enter a phone number or an email address." });
  });
export class ContactEnquiryDto extends createZodDto(contactEnquirySchema) {}
export class ContactEnquiryResultDto extends createZodDto(z.object({ received: z.literal(true) })) {}
