import type { Locale } from "./locales";

export type Localized = { text: string; /** Language of `text`; differs from the page locale when we fell back to English. */ lang: Locale };

/**
 * Picks `field` for the page locale. Arabic falls back to English when no Arabic text exists, and reports the real
 * language so the UI can set `lang="en"` on that fragment (correct screen-reader pronunciation and font choice).
 */
export function pick(source: object, field: string, locale: Locale): Localized | null {
  const row = source as Record<string, unknown>;
  const en = row[`${field}En`];
  const ar = row[`${field}Ar`];
  if (locale === "ar" && typeof ar === "string" && ar.trim()) return { text: ar, lang: "ar" };
  if (typeof en === "string" && en.trim()) return { text: en, lang: "en" };
  if (typeof ar === "string" && ar.trim()) return { text: ar, lang: "ar" };
  return null;
}

/** Same as `pick` for `{ en, ar }` JSON content blocks keyed by field name. */
export function pickContent(block: { en?: Record<string, unknown>; ar?: Record<string, unknown> } | undefined, field: string, locale: Locale): unknown {
  const ar = block?.ar?.[field];
  const en = block?.en?.[field];
  const nonEmpty = (v: unknown) => !(v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0));
  if (locale === "ar" && nonEmpty(ar)) return ar;
  return nonEmpty(en) ? en : nonEmpty(ar) ? ar : undefined;
}
