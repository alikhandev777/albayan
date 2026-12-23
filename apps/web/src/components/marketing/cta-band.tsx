import Link from "next/link";
import { Armchair, FileUp, MessageCircle, Phone } from "lucide-react";
import { buttonVariants, Container, cn } from "@albayan/ui";
import type { Locale, Messages } from "@albayan/i18n";
import type { PublicSettingsDto } from "@albayan/api-client";
import { whatsappLink } from "@albayan/validation";
import { localePath } from "@/lib/locale";

/**
 * Closing conversion band used on the home page and catalogue indexes. The two quote entry points mirror the two
 * business lines; WhatsApp and phone are the approved direct channels.
 */
export function CtaBand({ locale, m, settings, title, body, uploadLabel }: { locale: Locale; m: Messages; settings: PublicSettingsDto; title?: string; body?: string; uploadLabel?: string }) {
  const c = settings.contact;
  const starter = (locale === "ar" ? settings.whatsappStarterAr : null) ?? settings.whatsappStarterEn;
  return (
    <Container as="section" className="py-14 lg:py-20">
      <div className="relative overflow-hidden rounded-xl bg-navy text-white shadow-sheet">
        <div aria-hidden className="blueprint-dark absolute inset-0" />
        <svg aria-hidden viewBox="0 0 400 400" className="absolute -end-24 -top-24 size-[26rem] text-teal-line/30" fill="none" stroke="currentColor" strokeWidth="1">
          <circle cx="200" cy="200" r="120" /><circle cx="200" cy="200" r="170" strokeDasharray="4 6" /><path d="M200 20 V380 M20 200 H380" strokeDasharray="2 8" />
        </svg>
        <div className="relative grid gap-10 p-8 sm:p-12 lg:grid-cols-[1.2fr_1fr] lg:items-center lg:p-16">
          <div className="space-y-4">
            <p className="eyebrow eyebrow-dark">{m.marketing.ctaEyebrow}</p>
            <h2 className="text-3xl font-bold leading-tight sm:text-4xl">{title ?? m.home.quoteTitle}</h2>
            <p className="max-w-xl text-lg text-white/80">{body ?? m.home.quoteBody}</p>
          </div>
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <Link href={localePath(locale, "/quote?type=LAB_PRODUCTS")} className={cn(buttonVariants({ size: "lg" }), "bg-white text-navy hover:bg-mint")}>
                <FileUp className="size-5" aria-hidden /> {uploadLabel ?? m.home.sendList}
              </Link>
              <Link href={localePath(locale, "/quote?type=FURNITURE_PROJECT")} className={buttonVariants({ size: "lg" })}>
                <Armchair className="size-5" aria-hidden /> {m.furniture.planYourSpace}
              </Link>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/15 pt-5 text-sm">
              <span className="text-white/60">{m.marketing.ctaOr}</span>
              <a href={whatsappLink(c.whatsapp, starter)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 font-semibold text-white hover:text-mint">
                <MessageCircle className="size-4 text-mint" aria-hidden /> <span className="grow-line">{m.marketing.ctaWhatsapp}</span>
              </a>
              <a href={`tel:${c.phone}`} className="inline-flex items-center gap-2 font-semibold text-white hover:text-mint">
                <Phone className="size-4 text-mint" aria-hidden /> <span className="sr-only">{m.marketing.ctaCall}</span><bdi dir="ltr" className="grow-line">{c.phone}</bdi>
              </a>
            </div>
          </div>
        </div>
      </div>
    </Container>
  );
}
