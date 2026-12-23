import Link from "next/link";
import { Armchair, ArrowRight, ChevronDown } from "lucide-react";
import { Container, buttonVariants, cn } from "@albayan/ui";
import type { Locale, Messages } from "@albayan/i18n";
import type { BrandListDto, CategoryListDto, FurnitureListDto } from "@albayan/api-client";
import { localePath } from "@/lib/locale";
import { loc, productCountLabel } from "@/lib/utils";
import { FURNITURE_GLYPH, glyphFor } from "./graphics";
import { MegaNavCloser } from "./mega-nav-closer";

type Cat = CategoryListDto["items"][number];
type Brand = BrandListDto["items"][number];
type Range = FurnitureListDto["items"][number];

const link = "relative inline-flex h-full items-center whitespace-nowrap px-2.5 text-[0.92rem] font-semibold text-navy transition-colors hover:text-teal group-hover:text-teal";

/**
 * Desktop navigation with mega panels for the two business lines. Pure CSS (hover + focus-within), so it works
 * without client JS and stays keyboard reachable: tabbing into the trigger opens the panel and walks its links.
 */
export function MegaNav({ locale, m, categories, brands, ranges }: { locale: Locale; m: Messages; categories: Cat[]; brands: Brand[]; ranges: Range[] }) {
  const k = m.marketing;
  const top = categories.filter((c) => !c.parentSlug);
  const panel = "mega-panel invisible absolute inset-x-0 top-full translate-y-1 border-y border-line bg-white opacity-0 shadow-pop transition-all duration-150 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 z-50 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100";
  return (
    <nav id="mega-nav" aria-label={m.nav.primary} className="hidden flex-1 items-stretch justify-center gap-0.5 xl:flex">
      <div className="group flex self-stretch"><Link href={localePath(locale)} className={link}>{m.nav.home}</Link></div>

      <div className="group flex self-stretch">
        <Link href={localePath(locale, "/lab-products")} className={cn(link, "gap-1")}>
          {m.nav.labProducts}<ChevronDown className="size-4 text-teal transition-transform group-hover:rotate-180" aria-hidden />
        </Link>
        <div className={panel}>
          <Container className="grid grid-cols-[1fr_17rem] gap-10 py-8">
            <div>
              <p className="eyebrow mb-4">{k.menuLabCategories}</p>
              <ul className="grid grid-cols-3 gap-x-2 gap-y-1">
                {top.map((c) => {
                  const name = loc(c, "name", locale);
                  const Icon = glyphFor(c.slug);
                  return (
                    <li key={c.id}>
                      <Link href={localePath(locale, `/lab-products/${c.slug}`)} className="group/i flex h-full items-start gap-3 rounded-md border border-transparent p-3 transition-colors hover:border-navy">
                        <span className="grid size-9 shrink-0 place-items-center rounded-md bg-navy text-white transition-colors group-hover/i:bg-teal"><Icon className="size-[1.1rem]" strokeWidth={1.7} aria-hidden /></span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold leading-snug text-navy group-hover/i:text-teal" lang={name.lang}>{name.text}</span>
                          {c.productCount > 0 ? <span className="text-xs text-muted">{productCountLabel(m, c.productCount)}</span> : null}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <Link href={localePath(locale, "/products")} className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-teal">
                <span className="grow-line">{k.menuLabBrowseAll}</span><ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
              </Link>
            </div>
            <div className="border-s border-line ps-8">
              <p className="eyebrow mb-4">{k.menuLabBrands}</p>
              <ul className="space-y-0.5">
                {brands.slice(0, 9).map((b) => (
                  <li key={b.id}><Link href={localePath(locale, `/brands/${b.slug}`)} className="block px-2 py-1.5 text-sm font-medium text-navy hover:text-teal" lang={loc(b, "name", locale).lang}>{loc(b, "name", locale).text}</Link></li>
                ))}
              </ul>
              <Link href={localePath(locale, "/brands")} className="mt-3 inline-flex px-2 text-sm font-bold text-teal"><span className="grow-line">{k.brandsRibbonCta}</span></Link>
            </div>
          </Container>
        </div>
      </div>

      <div className="group flex self-stretch">
        <Link href={localePath(locale, "/furniture")} className={cn(link, "gap-1")}>
          {m.nav.furniture}<ChevronDown className="size-4 text-teal transition-transform group-hover:rotate-180" aria-hidden />
        </Link>
        <div className={panel}>
          <Container className="grid grid-cols-[1fr_19rem] gap-10 py-8">
            <div>
              <p className="eyebrow mb-4">{k.menuFurnitureRanges}</p>
              <ul className="grid grid-cols-2 gap-x-2 gap-y-1">
                {ranges.map((r) => {
                  const name = loc(r, "name", locale);
                  const sum = loc(r, "summary", locale);
                  const Icon = FURNITURE_GLYPH[r.kind] ?? Armchair;
                  return (
                    <li key={r.id}>
                      <Link href={localePath(locale, `/furniture/${r.slug}`)} className="group/i flex h-full items-start gap-3 rounded-md border border-transparent p-3 transition-colors hover:border-navy">
                        <span className="grid size-9 shrink-0 place-items-center rounded-md bg-navy text-white transition-colors group-hover/i:bg-teal"><Icon className="size-[1.1rem]" strokeWidth={1.7} aria-hidden /></span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold leading-snug text-navy group-hover/i:text-teal" lang={name.lang}>{name.text}</span>
                          {sum.text ? <span className="line-clamp-1 text-xs text-muted" lang={sum.lang}>{sum.text}</span> : null}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
            <div className="flex flex-col justify-between gap-5 rounded-lg border border-line p-6">
              <p className="text-[0.95rem] font-medium leading-relaxed text-navy">{k.menuFurnitureCta}</p>
              <Link href={localePath(locale, "/quote?type=FURNITURE_PROJECT")} className={buttonVariants({ variant: "primary" })}>{m.furniture.planYourSpace}</Link>
            </div>
          </Container>
        </div>
      </div>

      {[
        { href: "/brands", label: m.nav.brands },
        { href: "/projects", label: m.nav.projects },
        { href: "/about", label: m.nav.about },
        { href: "/contact", label: m.nav.contact },
      ].map((i) => <Link key={i.href} href={localePath(locale, i.href)} className={link}>{i.label}</Link>)}
      <MegaNavCloser navId="mega-nav" />
    </nav>
  );
}
