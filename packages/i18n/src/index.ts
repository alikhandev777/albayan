export * from "./locales";
export * from "./localized";
export * from "./format";
export { en, type Messages } from "./messages/en";
export { ar } from "./messages/ar";
import { en, type Messages } from "./messages/en";
import { ar } from "./messages/ar";
import type { Locale } from "./locales";

const dictionaries: Record<Locale, Messages> = { en, ar };
export const getMessages = (locale: Locale): Messages => dictionaries[locale];

/** Replaces {name} placeholders. Missing variables are left visible so gaps are noticed in review. */
export function fmt(template: string, vars: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}
