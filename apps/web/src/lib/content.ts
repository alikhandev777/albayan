import { pickContent, type Locale } from "@albayan/i18n";

type Blocks = Record<string, { en: Record<string, unknown>; ar: Record<string, unknown> }>;

/** Reads a CMS field for the page locale with English fallback. Returns the fallback when the block is unpublished. */
export function text(blocks: Blocks, key: string, field: string, locale: Locale, fallback = ""): { text: string; lang: string | undefined } {
  const block = blocks[key];
  const v = pickContent(block, field, locale);
  if (typeof v !== "string" || !v) return { text: fallback, lang: undefined };
  const arabicWasUsed = locale === "ar" && typeof block?.ar?.[field] === "string" && !!block.ar[field];
  return { text: v, lang: locale === "ar" && !arabicWasUsed ? "en" : undefined };
}

export function list<T = unknown>(blocks: Blocks, key: string, field: string, locale: Locale): T[] {
  const v = pickContent(blocks[key], field, locale);
  return Array.isArray(v) ? (v as T[]) : [];
}

export function obj(blocks: Blocks, key: string, field: string, locale: Locale): Record<string, string> | undefined {
  const v = pickContent(blocks[key], field, locale);
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, string>) : undefined;
}
