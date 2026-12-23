import type { Locale } from "@albayan/i18n";
import { pick } from "@albayan/i18n";

/** Convenience wrapper returning `{ text, lang }` where `lang` is only set when it differs from the page language. */
export function loc(row: object, field: string, locale: Locale): { text: string; lang: string | undefined } {
  const p = pick(row, field, locale);
  if (!p) return { text: "", lang: undefined };
  return { text: p.text, lang: p.lang === locale ? undefined : p.lang };
}

/** Accepts the loosely typed Next searchParams value. */
export const one = (v: string | string[] | undefined): string | undefined => (Array.isArray(v) ? v[0] : v) || undefined;
export const intParam = (v: string | string[] | undefined, fallback = 1): number => {
  const n = Number.parseInt(one(v) ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

export function qs(params: Record<string, string | number | undefined | null>): string {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") u.set(k, String(v));
  const s = u.toString();
  return s ? `?${s}` : "";
}

/** "{count} products" with the singular form for exactly one. */
export function productCountLabel(m: { lab: { productCount: string }; marketing: { productCountOne: string } }, count: number): string {
  return count === 1 ? m.marketing.productCountOne : m.lab.productCount.replace("{count}", String(count));
}
