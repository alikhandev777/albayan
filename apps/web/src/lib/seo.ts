import type { Metadata } from "next";
import { DEFAULT_LOCALE, LOCALES, type Locale } from "@albayan/i18n";
import type { PublicSettingsDto } from "@albayan/api-client";
import { ROBOTS_INDEX, SITE_URL } from "./config";
import { enabledLocales } from "./locale";

type Opts = {
  settings: PublicSettingsDto;
  locale: Locale;
  /** Path WITHOUT locale prefix, e.g. "/products/ct-15". */
  path: string;
  title: string;
  description?: string | null | undefined;
  image?: string | null | undefined;
  noindex?: boolean;
  /** Locales this specific page exists in (default: every enabled locale). */
  availableIn?: Locale[];
  canonicalOverride?: string | null | undefined;
  type?: "website" | "article";
};

/** Unique title + description, canonical, hreflang alternates (incl. x-default), Open Graph and robots. */
export function buildMetadata({ settings, locale, path, title, description, image, noindex, availableIn, canonicalOverride, type = "website" }: Opts): Metadata {
  const locales = (availableIn ?? enabledLocales(settings)).filter((l) => (LOCALES as readonly string[]).includes(l));
  const url = (l: Locale) => `${SITE_URL}/${l}${path === "/" ? "" : path}`;
  const desc = (description ?? "").trim().slice(0, 200) || (locale === "ar" ? settings.seo.defaultDescriptionAr : null) || settings.seo.defaultDescriptionEn;
  const siteName = (locale === "ar" ? settings.seo.siteNameAr : null) ?? settings.seo.siteNameEn;
  const languages = Object.fromEntries(locales.map((l) => [l, url(l)]));
  if (locales.includes(DEFAULT_LOCALE)) languages["x-default"] = url(DEFAULT_LOCALE);
  const index = ROBOTS_INDEX && !noindex;
  const ogImage = image ?? settings.seo.defaultOgImageUrl ?? undefined;
  return {
    title,
    description: desc,
    metadataBase: new URL(SITE_URL),
    alternates: { canonical: canonicalOverride ?? url(locale), languages },
    robots: index ? { index: true, follow: true } : { index: false, follow: false },
    openGraph: {
      type,
      siteName,
      title,
      description: desc,
      url: url(locale),
      locale: locale === "ar" ? "ar_SA" : "en_GB",
      alternateLocale: locales.filter((l) => l !== locale).map((l) => (l === "ar" ? "ar_SA" : "en_GB")),
      ...(ogImage ? { images: [{ url: ogImage }] } : {}),
    },
    twitter: { card: ogImage ? "summary_large_image" : "summary", title, description: desc },
  };
}

/** schema.org JSON-LD helpers (rendered with JSON.stringify — never concatenated into markup). */
export const organizationJsonLd = (settings: PublicSettingsDto) => ({
  "@context": "https://schema.org",
  "@type": "Organization",
  name: settings.contact.companyNameEn,
  url: SITE_URL,
  telephone: settings.contact.phone,
  email: settings.contact.email,
  address: { "@type": "PostalAddress", streetAddress: settings.contact.addressEn, addressCountry: "SA" },
});

export const jsonLdScript = (data: unknown) => ({ __html: JSON.stringify(data).replace(/</g, "\\u003c") });
