import type { FieldDef } from "./resource";

export const STATUS_OPTIONS = [
  { value: "DRAFT", label: "Draft (not public)" },
  { value: "PUBLISHED", label: "Published" },
  { value: "ARCHIVED", label: "Archived (hidden, history kept)" },
];
export const VERIFY_OPTIONS = [
  { value: "PENDING", label: "Pending verification" },
  { value: "VERIFIED", label: "Verified" },
  { value: "REJECTED", label: "Rejected" },
];

/** Localised SEO fields. Empty values fall back to safe defaults derived from the page content. */
export const seoFields: FieldDef[] = [
  { name: "seoTitleEn", label: "SEO title (English)", tab: "seo", hint: "Up to 70 characters. Leave empty to use the name." },
  { name: "seoTitleAr", label: "SEO title (Arabic)", tab: "seo" },
  { name: "seoDescriptionEn", label: "SEO description (English)", type: "textarea", rows: 3, tab: "seo", hint: "Up to 200 characters." },
  { name: "seoDescriptionAr", label: "SEO description (Arabic)", type: "textarea", rows: 3, tab: "seo" },
  { name: "canonicalOverride", label: "Canonical URL override", tab: "seo", hint: "Only if this page duplicates another. Leave empty normally." },
];

export const slugField = (hint = "Lowercase letters, numbers and hyphens. Changing it later changes the public URL."): FieldDef => ({ name: "slug", label: "URL slug", required: true, tab: "details", hint });
