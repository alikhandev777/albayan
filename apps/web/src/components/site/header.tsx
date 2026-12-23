import Link from "next/link";
import { Phone } from "lucide-react";
import { buttonVariants, Container, cn } from "@albayan/ui";
import type { Locale, Messages } from "@albayan/i18n";
import type { PublicSettingsDto } from "@albayan/api-client";
import { enabledLocales, localePath } from "@/lib/locale";
import { MobileMenu } from "./mobile-menu";
import { LanguageSwitcher } from "./language-switcher";
import { QuoteBadge } from "./quote-badge";
import { SearchBox } from "./search-box";
import { Wordmark } from "./wordmark";

export function Header({ locale, m, settings }: { locale: Locale; m: Messages; settings: PublicSettingsDto }) {
  const nav = [
    { href: localePath(locale), label: m.nav.home },
    { href: localePath(locale, "/lab-products"), label: m.nav.labProducts },
    { href: localePath(locale, "/furniture"), label: m.nav.furniture },
    { href: localePath(locale, "/brands"), label: m.nav.brands },
    { href: localePath(locale, "/projects"), label: m.nav.projects },
    { href: localePath(locale, "/about"), label: m.nav.about },
    { href: localePath(locale, "/contact"), label: m.nav.contact },
  ];
  const locales = enabledLocales(settings);
  const quoteHref = localePath(locale, "/quote");
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <Container className="flex h-16 items-center gap-3 lg:h-20 lg:gap-6">
        <MobileMenu nav={nav} label={m.common.menu} closeLabel={m.common.close} navLabel={m.nav.primary} />
        <Link href={localePath(locale)} className="shrink-0">
          <Wordmark />
          {/* Visible text stays the accessible name (WCAG 2.5.3); "Home" is appended for screen readers. */}
          <span className="sr-only"> {m.common.home}</span>
        </Link>
        <nav aria-label={m.nav.primary} className="hidden flex-1 items-center justify-center gap-0.5 xl:flex">
          {nav.map((i) => (
            <Link key={i.href} href={i.href} className="whitespace-nowrap rounded-md px-2.5 py-2 text-[0.92rem] font-semibold text-navy transition-colors hover:bg-mint hover:text-teal-dark">
              {i.label}
            </Link>
          ))}
        </nav>
        <div className="ms-auto flex items-center gap-2">
          <a href={`tel:${settings.contact.phone}`} className="hidden items-center gap-2 rounded-md px-2 py-2 text-sm font-semibold text-navy hover:bg-mint 2xl:inline-flex" aria-label={`${m.header.call} ${settings.contact.phone}`}>
            <Phone className="size-4 text-teal" aria-hidden />
            <bdi dir="ltr">{settings.contact.phone}</bdi>
          </a>
          {locales.length > 1 ? <LanguageSwitcher locale={locale} locales={locales} label={m.common.switchLanguage} /> : null}
          <QuoteBadge href={quoteHref} label={m.header.quoteList} countLabel={m.header.quoteListCount} />
          <Link href={quoteHref} className={cn(buttonVariants({ variant: "primary", size: "md" }), "h-10 px-3 text-sm sm:h-11 sm:px-5 sm:text-base")}>
            {m.nav.requestQuote}
          </Link>
        </div>
      </Container>
      <div className="border-t border-line bg-surface-alt">
        <Container className="py-2">
          <SearchBox locale={locale} placeholder={m.header.searchPlaceholder} label={m.header.searchLabel} submitLabel={m.common.search} />
        </Container>
      </div>
    </header>
  );
}
