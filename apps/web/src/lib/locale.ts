import { notFound } from "next/navigation";
import { DEFAULT_LOCALE, LOCALES, isLocale, type Locale } from "@albayan/i18n";
import type { PublicSettingsDto } from "@albayan/api-client";

/** Locales the business has approved for public use. English is always available. */
export function enabledLocales(settings: PublicSettingsDto): Locale[] {
  const fromSettings = settings.locales.enabled.filter(isLocale);
  // Defence in depth: Arabic needs BOTH the server-side approval flag and the deployment switch.
  const arabicOk = process.env.NEXT_PUBLIC_ARABIC_ENABLED === "true";
  return LOCALES.filter((l) => l === DEFAULT_LOCALE || (fromSettings.includes(l) && (l !== "ar" || arabicOk)));
}

/** Validates the `[locale]` route param; unknown or not-yet-approved locales are a 404, never a broken page. */
export function assertLocale(raw: string, settings: PublicSettingsDto): Locale {
  if (!isLocale(raw) || !enabledLocales(settings).includes(raw)) notFound();
  return raw;
}

export const localePath = (locale: Locale, path = "") => `/${locale}${path === "/" ? "" : path}`;
