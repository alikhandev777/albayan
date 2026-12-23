import Image from "next/image";
import type { Locale } from "@albayan/i18n";
import { cn } from "@albayan/ui";
import { GlyphTile } from "@/components/site/graphics";

type Img = { url: string; altEn: string | null; altAr: string | null; width: number | null; height: number | null } | null | undefined;

/**
 * Approved imagery only. When none exists a neutral branded tile with the category glyph is shown, never unrelated
 * stock photography. `alt` is the localized description from the media library.
 */
export function CatalogueImage({ image, locale, fallbackAlt, className, sizes, priority, slug, kind }: { image: Img; locale: Locale; fallbackAlt: string; className?: string; sizes: string; priority?: boolean; slug?: string | null | undefined; kind?: string | undefined }) {
  if (!image) return <GlyphTile slug={slug} {...(kind ? { kind } : {})} {...(className ? { className } : {})} />;
  const alt = (locale === "ar" ? image.altAr : null) ?? image.altEn ?? fallbackAlt;
  return (
    <div className={cn("relative aspect-[4/3] overflow-hidden bg-mint", className)}>
      <Image src={image.url} alt={alt} fill sizes={sizes} priority={priority} className="object-contain p-2 transition-transform duration-500 group-hover:scale-[1.04]" />
    </div>
  );
}
