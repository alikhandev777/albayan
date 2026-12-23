import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@albayan/i18n";
import type { BrandListDto } from "@albayan/api-client";
import { localePath } from "@/lib/locale";
import { loc } from "@/lib/utils";

type Brand = BrandListDto["items"][number];

/**
 * Slow-moving ribbon of the brands in the range. The list is rendered twice so the loop is seamless; the copy is
 * hidden from assistive tech and from tab order, so each brand is announced and focusable exactly once.
 */
export function BrandRibbon({ brands, locale, label }: { brands: Brand[]; locale: Locale; label: string }) {
  if (brands.length === 0) return null;
  const duration = `${Math.max(28, brands.length * 4)}s`;
  const row = (copy: boolean) => (
    <ul className="flex shrink-0 items-center gap-3 pe-3" aria-hidden={copy || undefined}>
      {brands.map((b) => {
        const name = loc(b, "name", locale);
        return (
          <li key={`${copy ? "c" : "o"}-${b.id}`}>
            <Link href={localePath(locale, `/brands/${b.slug}`)} tabIndex={copy ? -1 : undefined} lang={name.lang}
              className="flex h-14 items-center gap-3 rounded-md border border-line bg-white px-5 text-base font-bold tracking-tight text-navy transition-colors hover:border-teal hover:text-teal-dark">
              {b.logo ? (
                <span className="relative block h-8 w-24"><Image src={b.logo.url} alt={copy ? "" : (b.logo.altEn ?? name.text)} fill sizes="96px" className="object-contain" /></span>
              ) : (
                <>
                  <span aria-hidden className="size-2 rotate-45 bg-teal" />
                  <span className="whitespace-nowrap">{name.text}</span>
                </>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
  return (
    <nav aria-label={label} className="marquee-host fade-edges overflow-hidden">
      <div className="marquee" style={{ ["--marquee-duration" as string]: duration }}>
        {row(false)}
        {row(true)}
      </div>
    </nav>
  );
}
