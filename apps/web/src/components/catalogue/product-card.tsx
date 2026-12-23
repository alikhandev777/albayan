import Link from "next/link";
import type { ProductListResponseDto } from "@albayan/api-client";
import { fmt, type Locale, type Messages } from "@albayan/i18n";
import { Badge, Ltr } from "@albayan/ui";
import { localePath } from "@/lib/locale";
import { loc } from "@/lib/utils";
import { CatalogueImage } from "./image";

type Item = ProductListResponseDto["items"][number];

export function ProductCard({ p, locale, m, priority }: { p: Item; locale: Locale; m: Messages; priority?: boolean }) {
  const name = loc(p, "name", locale);
  const short = loc(p, "shortDescription", locale);
  const brand = p.brand ? loc(p.brand, "name", locale) : null;
  return (
    <li className="group relative flex flex-col overflow-hidden rounded-lg border border-line bg-white shadow-card lift">
      <Link href={localePath(locale, `/products/${p.slug}`)} className="block" tabIndex={-1} aria-hidden>
        <CatalogueImage image={p.image} slug={p.categories[0]?.slug ?? p.brand?.slug} locale={locale} fallbackAlt={name.text} sizes="(min-width:1024px) 22vw, (min-width:640px) 45vw, 90vw" priority={priority} />
      </Link>
      <div className="flex flex-1 flex-col gap-2 p-4">
        {brand ? <p className="text-xs font-bold uppercase tracking-wide text-teal" lang={brand.lang}>{brand.text}</p> : null}
        <h3 className="text-base font-semibold leading-snug text-navy">
          <Link href={localePath(locale, `/products/${p.slug}`)} className="after:absolute after:inset-0 hover:underline" lang={name.lang}>{name.text}</Link>
        </h3>
        {p.code ? <p className="text-sm text-muted">{m.product.itemCode}: <Ltr className="font-mono">{p.code}</Ltr></p> : null}
        {short.text ? <p className="line-clamp-2 text-sm text-muted" lang={short.lang}>{short.text}</p> : null}
        <div className="mt-auto flex items-center justify-between pt-2">
          {p.variantCount > 0 ? <Badge tone="teal">{fmt(m.product.variantCount, { count: p.variantCount })}</Badge> : <span />}
        </div>
      </div>
    </li>
  );
}
