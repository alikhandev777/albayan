import Link from "next/link";
import { ArrowRight, Globe, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { Container } from "@albayan/ui";
import { fmt, type Locale, type Messages } from "@albayan/i18n";
import type { CategoryListDto, FurnitureListDto, PublicSettingsDto } from "@albayan/api-client";
import { whatsappLink } from "@albayan/validation";
import { localePath } from "@/lib/locale";
import { loc } from "@/lib/utils";
import { Wordmark } from "./wordmark";

type Props = { locale: Locale; m: Messages; settings: PublicSettingsDto; categories?: CategoryListDto["items"]; ranges?: FurnitureListDto["items"] };

export function Footer({ locale, m, settings, categories = [], ranges = [] }: Props) {
  const c = settings.contact;
  const company = [
    [m.nav.brands, "/brands"], [m.nav.projects, "/projects"], [m.nav.about, "/about"],
    [m.nav.contact, "/contact"], [m.nav.requestQuote, "/quote"],
  ] as const;
  const lab = categories.filter((x) => !x.parentSlug).slice(0, 8);
  const heading = "mb-4 text-xs font-bold uppercase tracking-[0.16em] text-teal-line";
  const item = "text-white/80 transition-colors hover:text-white";
  return (
    <footer className="relative mt-4 overflow-hidden bg-navy text-white">
      <div aria-hidden className="blueprint-dark absolute inset-0 opacity-60" />
      <div aria-hidden className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-teal via-teal-line to-teal" />
      <Container className="relative grid gap-12 py-14 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="space-y-6">
          <Wordmark inverse />
          <p className="max-w-sm text-sm leading-relaxed text-white/75">{m.meta.tagline}.</p>
          <address className="space-y-3 text-sm not-italic text-white/85">
            <p className="flex gap-2.5"><MapPin className="mt-0.5 size-4 shrink-0 text-teal-line" aria-hidden /><span>{(locale === "ar" ? c.addressAr : null) ?? c.addressEn}</span></p>
            <p className="flex items-center gap-2.5"><Phone className="size-4 shrink-0 text-teal-line" aria-hidden />
              <span>{c.contactPerson ? <span className="text-white/65">{c.contactPerson} · </span> : null}<a href={`tel:${c.phone}`} className="hover:underline"><bdi dir="ltr">{c.phone}</bdi></a></span>
            </p>
            <p className="flex items-center gap-2.5"><Mail className="size-4 shrink-0 text-teal-line" aria-hidden /><a href={`mailto:${c.email}`} className="break-all hover:underline"><bdi dir="ltr">{c.email}</bdi></a></p>
            <p className="flex items-center gap-2.5"><Globe className="size-4 shrink-0 text-teal-line" aria-hidden /><span><span className="sr-only">{m.footer.website}: </span><bdi dir="ltr">{c.website}</bdi></span></p>
          </address>
          <a href={whatsappLink(c.whatsapp)} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-md border border-white/25 px-4 text-sm font-semibold text-white transition-colors hover:border-mint hover:bg-white/5">
            <MessageCircle className="size-4 text-mint" aria-hidden /> {m.marketing.ctaWhatsapp}
          </a>
        </div>

        {lab.length > 0 ? (
          <nav aria-label={m.nav.labProducts}>
            <h2 className={heading}>{m.nav.labProducts}</h2>
            <ul className="space-y-2.5 text-sm">
              {lab.map((x) => <li key={x.id}><Link href={localePath(locale, `/lab-products/${x.slug}`)} className={item} lang={loc(x, "name", locale).lang}>{loc(x, "name", locale).text}</Link></li>)}
              <li><Link href={localePath(locale, "/lab-products")} className="inline-flex items-center gap-1 font-semibold text-mint hover:text-white">{m.common.viewAll}<ArrowRight className="size-3.5 rtl:rotate-180" aria-hidden /></Link></li>
            </ul>
          </nav>
        ) : null}

        {ranges.length > 0 ? (
          <nav aria-label={m.nav.furniture}>
            <h2 className={heading}>{m.nav.furniture}</h2>
            <ul className="space-y-2.5 text-sm">
              {ranges.map((r) => <li key={r.id}><Link href={localePath(locale, `/furniture/${r.slug}`)} className={item} lang={loc(r, "name", locale).lang}>{loc(r, "name", locale).text}</Link></li>)}
            </ul>
          </nav>
        ) : null}

        <nav aria-label={m.footer.explore}>
          <h2 className={heading}>{m.footer.explore}</h2>
          <ul className="space-y-2.5 text-sm">
            {company.map(([label, path]) => <li key={path}><Link href={localePath(locale, path)} className={item}>{label}</Link></li>)}
          </ul>
        </nav>
      </Container>
      <div className="relative border-t border-white/10">
        <Container className="flex flex-col items-center justify-between gap-2 py-5 text-xs text-white/60 sm:flex-row">
          <span>{fmt(m.footer.rights, { year: new Date().getFullYear() })}</span>
          <Link href={localePath(locale, "/privacy")} className="hover:text-white">{m.footer.privacy}</Link>
        </Container>
      </div>
    </footer>
  );
}
