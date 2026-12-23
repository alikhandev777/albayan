import type { Locale } from "./locales";

/**
 * Arabic pages keep Western (Latin) digits — standard for Saudi business — so quantities, dimensions, codes and
 * phone numbers stay identical and unambiguous across languages.
 */
const tag = (locale: Locale) => (locale === "ar" ? "ar-SA-u-nu-latn-ca-gregory" : "en-GB");

export const formatNumber = (n: number, locale: Locale) => new Intl.NumberFormat(tag(locale)).format(n);

export const formatDate = (iso: string | Date, locale: Locale) =>
  new Intl.DateTimeFormat(tag(locale), { dateStyle: "medium", timeZone: "Asia/Riyadh" }).format(typeof iso === "string" ? new Date(iso) : iso);

export const formatDateTime = (iso: string | Date, locale: Locale) =>
  new Intl.DateTimeFormat(tag(locale), { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Riyadh" }).format(typeof iso === "string" ? new Date(iso) : iso);

export const formatFileSize = (bytes: number, locale: Locale) =>
  bytes >= 1024 * 1024 ? `${formatNumber(Math.round((bytes / 1024 / 1024) * 10) / 10, locale)} MB` : `${formatNumber(Math.max(1, Math.round(bytes / 1024)), locale)} KB`;
