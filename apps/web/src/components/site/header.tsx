import Link from "next/link";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { buttonVariants, Container, cn } from "@albayan/ui";
import type { Locale, Messages } from "@albayan/i18n";
import type { BrandListDto, CategoryListDto, FurnitureListDto, PublicSettingsDto } from "@albayan/api-client";
import { whatsappLink } from "@albayan/validation";
import { enabledLocales, localePath } from "@/lib/locale";
import { loc } from "@/lib/utils";
import { MegaNav } from "./mega-nav";
import { MobileMenu } from "./mobile-menu";
import { LanguageSwitcher } from "./language-switcher";
import { QuoteBadge } from "./quote-badge";
import { SearchBox } from "./search-box";
import { SearchRow } from "./search-row";
import { Wordmark } from "./wordmark";

type Props = {
  locale: Locale;
  m: Messages;
  settings: PublicSettingsDto;
  categories?: CategoryListDto["items"];
  brands?: BrandListDto["items"];
  ranges?: FurnitureListDto["items"];
};

export function Header({ locale, m, settings, categories = [], brands = [], ranges = [] }: Props) {
  const c = settings.contact;
  const nav = [
    { href: localePath(locale), label: m.nav.home },
    { href: localePath(locale, "/lab-products"), label: m.nav.labProducts },
    { href: localePath(locale, "/furniture"), label: m.nav.furniture },
    { href: localePath(locale, "/brands"), label: m.nav.brands },
    { href: localePath(locale, "/projects"), label: m.nav.projects },
    { href: localePath(locale, "/about"), label: m.nav.about },
    { href: localePath(locale, "/contact"), label: m.nav.contact },
  ];
  const groups = [
    { title: m.nav.labProducts, links: categories.filter((x) => !x.parentSlug).map((x) => ({ href: localePath(locale, `/lab-products/${x.slug}`), label: loc(x, "name", locale).text })) },
    { title: m.nav.furniture, links: ranges.map((r) => ({ href: localePath(locale, `/furniture/${r.slug}`), label: loc(r, "name", locale).text })) },
  ].filter((g) => g.links.length > 0);
  const locales = enabledLocales(settings);
  const quoteHref = localePath(locale, "/quote");
  return (
    <>
      {/* utility bar: approved direct channels, always one tap away on tablet and up */}
      <div className="hidden bg-navy-deep text-white md:block">
        <Container className="flex h-10 items-center justify-between gap-6 text-[0.82rem]">
          <p className="flex items-center gap-5 text-white/80">
            <span className="inline-flex items-center gap-1.5"><MapPin className="size-3.5 text-teal-line" aria-hidden />{m.marketing.topbarLocation}</span>
            <span className="hidden text-white/60 lg:inline">{m.marketing.topbarQuoteNote}</span>
          </p>
          <ul className="flex items-center gap-5">
            <li><a href={`tel:${c.phone}`} className="inline-flex items-center gap-1.5 font-medium text-white/90 hover:text-white" aria-label={`${m.header.call} ${c.phone}`}><Phone className="size-3.5 text-teal-line" aria-hidden /><bdi dir="ltr">{c.phone}</bdi></a></li>
            <li className="hidden lg:block"><a href={`mailto:${c.email}`} className="inline-flex items-center gap-1.5 font-medium text-white/90 hover:text-white"><Mail className="size-3.5 text-teal-line" aria-hidden /><bdi dir="ltr">{c.email}</bdi></a></li>
            <li><a href={whatsappLink(c.whatsapp)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-mint hover:text-white"><MessageCircle className="size-3.5" aria-hidden />{m.header.whatsapp}</a></li>
          </ul>
        </Container>
      </div>

      <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/90">
        <div className="relative">
          <Container className="flex h-16 items-center gap-2 sm:gap-3 lg:h-20 lg:gap-6">
            <MobileMenu nav={nav} groups={groups} label={m.common.menu} closeLabel={m.common.close} navLabel={m.nav.primary} cta={{ href: quoteHref, label: m.nav.requestQuote }} />
            <Link href={localePath(locale)} className="shrink-0">
              <Wordmark compact />
              {/* Visible text stays the accessible name (WCAG 2.5.3); "Home" is appended for screen readers. */}
              <span className="sr-only"> {m.common.home}</span>
            </Link>
            <MegaNav locale={locale} m={m} categories={categories} brands={brands} ranges={ranges} />
            <div className="ms-auto flex items-center gap-1.5 sm:gap-2">
              {locales.length > 1 ? <LanguageSwitcher locale={locale} locales={locales} label={m.common.switchLanguage} /> : null}
              <QuoteBadge href={quoteHref} label={m.header.quoteList} countLabel={m.header.quoteListCount} />
              <Link href={quoteHref} className={cn(buttonVariants({ variant: "primary", size: "md" }), "h-10 px-3 text-sm shadow-card sm:h-11 sm:px-5 sm:text-base")}>
                {m.nav.requestQuote}
              </Link>
            </div>
          </Container>
        </div>
        <SearchRow homePath={localePath(locale)}>
          <div className="border-t border-line bg-surface-alt">
            <Container className="py-2">
              <SearchBox locale={locale} placeholder={m.header.searchPlaceholder} label={m.header.searchLabel} submitLabel={m.common.search} />
            </Container>
          </div>
        </SearchRow>
      </header>
    </>
  );
}
