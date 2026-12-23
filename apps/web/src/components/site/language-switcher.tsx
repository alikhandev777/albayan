"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Languages } from "lucide-react";
import { LOCALE_LABEL, otherLocale, type Locale } from "@albayan/i18n";

/** Swaps the locale segment of the CURRENT url (keeping path and filters), so every page has an equivalent page. */
export function LanguageSwitcher({ locale, locales, label }: { locale: Locale; locales: Locale[]; label: string }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const target = otherLocale(locale);
  if (!locales.includes(target)) return null;
  const rest = pathname.replace(new RegExp(`^/${locale}(?=/|$)`), "");
  const href = `/${target}${rest}${search ? `?${search}` : ""}`;
  return (
    <Link href={href} hrefLang={target} lang={target} className="inline-flex h-11 items-center gap-2 rounded-md px-3 text-sm font-semibold text-navy hover:bg-mint" aria-label={`${label}: ${LOCALE_LABEL[target].english}`}>
      <Languages className="size-4 text-teal" aria-hidden />
      {LOCALE_LABEL[target].native}
    </Link>
  );
}
