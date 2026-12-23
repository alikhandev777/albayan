import { z } from "zod";
import { normalizePhone } from "@albayan/validation";

export const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const slugSchema = z.string().trim().toLowerCase().min(1).max(120).regex(SLUG, "Use lowercase letters, numbers and single hyphens.");

/** Optional text where "" and null both mean "clear the value" and undefined means "leave unchanged". */
export const nullableText = (max: number) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v), z.string().trim().max(max).nullable().optional());

export const requiredText = (max: number) => z.string().trim().min(1).max(max);
export const uuid = z.string().uuid();
export const nullableUuid = z.preprocess((v) => (v === "" ? null : v), z.string().uuid().nullable().optional());
export const publishStatusSchema = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]);
export const verificationSchema = z.enum(["PENDING", "VERIFIED", "REJECTED"]);

export const seoShape = {
  seoTitleEn: nullableText(70),
  seoTitleAr: nullableText(70),
  seoDescriptionEn: nullableText(200),
  seoDescriptionAr: nullableText(200),
  canonicalOverride: z.preprocess((v) => (v === "" ? null : v), z.string().url().max(500).nullable().optional()),
  ogImageMediaId: nullableUuid,
};

/** The version the editor was looking at; a stale value produces 409 instead of a silent overwrite. */
export const versionField = z.number().int().positive();

export const adminPageQuery = z.object({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  q: z.string().trim().min(1).max(100).optional(),
  status: publishStatusSchema.optional(),
});

export function slugify(input: string): string {
  const s = input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
  return s || "item";
}

// ---------------- site settings (strongly validated per key) ----------------

const phone = z.string().trim().transform((v, ctx) => {
  const n = normalizePhone(v);
  if (!n) {
    ctx.addIssue({ code: "custom", message: "Enter a valid international phone number." });
    return z.NEVER;
  }
  return n;
});

export const settingSchemas = {
  contact: z.object({
    companyNameEn: requiredText(160),
    companyNameAr: z.string().trim().max(160).nullable(),
    phone,
    whatsapp: phone,
    email: z.string().trim().email().max(254),
    website: z.string().trim().min(3).max(200),
    addressEn: requiredText(400),
    addressAr: z.string().trim().max(400).nullable(),
    contactPerson: z.string().trim().max(120).nullable(),
    /** Must be an approved map link; never invent coordinates. */
    mapUrl: z.string().url().max(500).nullable(),
    businessHoursEn: z.string().trim().max(300).nullable(),
  }),
  whatsapp_starter: z.object({ en: requiredText(500), ar: z.string().trim().max(500).nullable() }),
  locales: z
    .object({
      enabled: z.array(z.enum(["en", "ar"])).min(1).refine((a) => a.includes("en"), "English must stay enabled."),
      default: z.enum(["en", "ar"]),
      arabicApproved: z.boolean(),
    })
    .superRefine((v, ctx) => {
      if (v.enabled.includes("ar") && !v.arabicApproved) {
        ctx.addIssue({ code: "custom", path: ["arabicApproved"], message: "Arabic can only be enabled after the business has reviewed and approved the Arabic content." });
      }
      if (!v.enabled.includes(v.default)) ctx.addIssue({ code: "custom", path: ["default"], message: "The default language must be enabled." });
    }),
  privacy: z.object({ noticeVersion: requiredText(40) }),
  seo: z.object({
    siteNameEn: requiredText(120),
    siteNameAr: z.string().trim().max(120).nullable(),
    defaultDescriptionEn: requiredText(200),
    defaultDescriptionAr: z.string().trim().max(200).nullable(),
    defaultOgImageUrl: z.string().url().max(500).nullable(),
  }),
} as const;

export type SettingsKey = keyof typeof settingSchemas;
export const SETTINGS_KEYS = Object.keys(settingSchemas) as SettingsKey[];

/**
 * PATCH schema from a field map: every field optional and — crucially — WITHOUT its create-time default.
 * (A default surviving into a PATCH would silently reset e.g. `status` to DRAFT when the client omits it.)
 */
type OptionalNoDefault<T extends z.ZodRawShape> = { [K in keyof T]: z.ZodOptional<T[K] extends z.ZodDefault<infer I> ? I : T[K]> };

export function updateOf<T extends z.ZodRawShape>(shape: T) {
  const out: Record<string, z.ZodType> = {};
  for (const [key, field] of Object.entries(shape)) {
    const inner = field instanceof z.ZodDefault ? (field as z.ZodDefault<z.ZodType>).unwrap() : field;
    out[key] = (inner as z.ZodType).optional();
  }
  return z.object(out as unknown as OptionalNoDefault<T>).extend({ version: versionField });
}
