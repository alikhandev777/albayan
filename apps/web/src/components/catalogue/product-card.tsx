import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ProductListResponseDto } from "@albayan/api-client";
import { fmt, type Locale, type Messages } from "@albayan/i18n";
import { Ltr } from "@albayan/ui";
import { localePath } from "@/lib/locale";
import { loc } from "@/lib/utils";
import { CatalogueImage } from "./image";

type Item = ProductListResponseDto["items"][number];

/**
 * Catalogue card. Commercial cues are the catalogue reference, brand, options count and a clear path to the quote;
 * there is deliberately no price (business model: quotation only).
 */
export function ProductCard({ p, locale, m, priority }: { p: Item; locale: Locale; m: Messages; priority?: boolean }) {
  const name = loc(p, "name", locale);
  const short = loc(p, "shortDescription", locale);
  const brand = p.brand ? loc(p.brand, "name", locale) : null;
  const href = localePath(locale, `/products/${p.slug}`);
  return (
    <li className="lift group relative flex flex-col overflow-hidden rounded-xl border border-line bg-white shadow-card">
      <div className="relative overflow-hidden">
        <Link href={href} className="block" tabIndex={-1} aria-hidden>
          <CatalogueImage image={p.image} slug={p.categories[0]?.slug ?? p.brand?.slug} locale={locale} fallbackAlt={name.text} sizes="(min-width:1024px) 22vw, (min-width:640px) 45vw, 90vw" priority={priority} />
        </Link>
        {p.code ? (
          <span className="pointer-events-none absolute start-3 top-3 rounded-sm border border-line bg-white/95 px-2 py-0.5 font-mono text-[0.7rem] font-semibold text-navy shadow-card">
            <Ltr>{p.code}</Ltr>
          </span>
        ) : null}
        {p.variantCount > 0 ? (
          <span className="pointer-events-none absolute end-3 top-3 rounded-full bg-teal px-2.5 py-0.5 text-[0.7rem] font-bold text-white">{fmt(m.product.variantCount, { count: p.variantCount })}</span>
        ) : null}
        {/* hover affordance on pointer devices; the whole card stays a single link for everyone */}
        <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 flex translate-y-full items-center justify-center gap-1.5 bg-navy/90 py-2 text-sm font-semibold text-white transition-transform duration-300 group-hover:translate-y-0">
          {m.marketing.productView}<ArrowRight className="size-4 rtl:rotate-180" />
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 border-t border-line p-5">
        {brand ? <p className="text-[0.7rem] font-bold uppercase tracking-[0.12em] text-teal" lang={brand.lang}>{brand.text}</p> : null}
        <h3 className="text-base font-semibold leading-snug text-navy">
          <Link href={href} className="after:absolute after:inset-0 group-hover:text-teal-dark" lang={name.lang}>{name.text}</Link>
        </h3>
        {p.code ? <p className="sr-only">{m.product.itemCode}: {p.code}</p> : null}
        {short.text ? <p className="line-clamp-2 text-sm text-muted" lang={short.lang}>{short.text}</p> : null}
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-dashed border-line pt-3 text-xs">
          <span className="font-semibold text-teal-dark">{m.marketing.productQuoteHint}</span>
          <ArrowRight aria-hidden className="size-4 text-line transition-all group-hover:translate-x-0.5 group-hover:text-teal rtl:rotate-180 rtl:group-hover:-translate-x-0.5" />
        </div>
      </div>
    </li>
  );
}
