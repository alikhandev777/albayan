import type { Metadata } from "next";
import { IBM_Plex_Sans_Arabic, Inter } from "next/font/google";
import type { ReactNode } from "react";
import { dirOf, getMessages, type Locale } from "@albayan/i18n";
import { Providers } from "@/components/providers";
import { Footer } from "@/components/site/footer";
import { Header } from "@/components/site/header";
import { WhatsAppFab } from "@/components/site/whatsapp-fab";
import { getBrands, getCategories, getFurniture, getSettings } from "@/lib/api.server";
import { assertLocale, enabledLocales } from "@/lib/locale";
import { buildMetadata, jsonLdScript, organizationJsonLd } from "@/lib/seo";
import "../globals.css";

const latin = Inter({ subsets: ["latin"], variable: "--font-latin", display: "swap" });
const arabic = IBM_Plex_Sans_Arabic({ subsets: ["arabic"], weight: ["400", "500", "600", "700"], variable: "--font-arabic", display: "swap" });

/** Only approved locales are pre-rendered; anything else is resolved (and 404'd) on demand. */
export async function generateStaticParams() {
  return enabledLocales(await getSettings()).map((locale) => ({ locale }));
}
export const dynamicParams = true;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const settings = await getSettings();
  const locale = assertLocale((await params).locale, settings);
  const m = getMessages(locale);
  return {
    ...buildMetadata({ settings, locale, path: "/", title: `${m.meta.siteName} | ${m.meta.tagline}` }),
    title: { default: `${m.meta.siteName} | ${m.meta.tagline}`, template: `%s | ${m.meta.siteName}` },
  };
}

export default async function LocaleLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const settings = await getSettings();
  const locale: Locale = assertLocale((await params).locale, settings);
  const m = getMessages(locale);
  const starter = (locale === "ar" ? settings.whatsappStarterAr : null) ?? settings.whatsappStarterEn;
  // Navigation data for the mega menus and footer. A catalogue outage must never take the whole shell down.
  const [categories, brands, ranges] = await Promise.all([
    getCategories(true).catch(() => []),
    getBrands().catch(() => []),
    getFurniture().catch(() => []),
  ]);
  return (
    <html lang={locale} dir={dirOf(locale)} className={`${latin.variable} ${arabic.variable}`}>
      <body className="min-h-dvh bg-white text-ink antialiased">
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-[60] focus:rounded-md focus:bg-navy focus:px-4 focus:py-3 focus:text-white">
          {m.common.skipToContent}
        </a>
        <Providers locale={locale} messages={m}>
          <Header locale={locale} m={m} settings={settings} categories={categories} brands={brands} ranges={ranges} />
          <main id="main" tabIndex={-1} className="focus:outline-none">{children}</main>
          <Footer locale={locale} m={m} settings={settings} categories={categories} ranges={ranges} />
          <WhatsAppFab number={settings.contact.whatsapp} message={starter} label={m.whatsappFallback} />
        </Providers>
        <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(organizationJsonLd(settings))} />
      </body>
    </html>
  );
}
