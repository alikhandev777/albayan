import Link from "next/link";
import { Globe, Mail, MapPin, Phone } from "lucide-react";
import { Container } from "@albayan/ui";
import { fmt, type Locale, type Messages } from "@albayan/i18n";
import type { PublicSettingsDto } from "@albayan/api-client";
import { whatsappLink } from "@albayan/validation";
import { localePath } from "@/lib/locale";
import { Wordmark } from "./wordmark";

export function Footer({ locale, m, settings }: { locale: Locale; m: Messages; settings: PublicSettingsDto }) {
  const c = settings.contact;
  const links = [
    [m.nav.labProducts, "/lab-products"], [m.nav.furniture, "/furniture"], [m.nav.brands, "/brands"], [m.nav.projects, "/projects"],
    [m.nav.about, "/about"], [m.nav.contact, "/contact"], [m.nav.requestQuote, "/quote"], [m.footer.privacy, "/privacy"],
  ] as const;
  return (
    <footer className="relative mt-12 bg-navy text-white">
      <div aria-hidden className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-teal via-mint to-teal" />
      <Container className="grid gap-10 py-10 md:grid-cols-3">
        <div className="space-y-4">
          <Wordmark inverse />
          <address className="space-y-3 text-sm not-italic text-white/85">
            <p className="flex gap-2"><MapPin className="mt-0.5 size-4 shrink-0 text-mint" aria-hidden /><span>{c.addressEn}</span></p>
          </address>
        </div>
        <nav aria-label={m.footer.explore}>
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-mint">{m.footer.explore}</h2>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
            {links.map(([label, path]) => (
              <li key={path}><Link href={localePath(locale, path)} className="text-white/90 underline-offset-4 hover:text-white hover:underline">{label}</Link></li>
            ))}
          </ul>
        </nav>
        <div>
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-mint">{m.footer.contactUs}</h2>
          <ul className="space-y-3 text-sm">
            <li className="flex items-start gap-2">
              <Phone className="mt-0.5 size-4 shrink-0 text-mint" aria-hidden />
              <span>
                {c.contactPerson ? <span className="block text-white/75">{c.contactPerson}</span> : null}
                <a href={`tel:${c.phone}`} className="hover:underline"><bdi dir="ltr">{c.phone}</bdi></a>
                <span className="mx-2 text-white/40" aria-hidden>•</span>
                <a href={whatsappLink(c.whatsapp)} className="hover:underline" rel="noopener noreferrer" target="_blank">WhatsApp</a>
              </span>
            </li>
            <li className="flex items-center gap-2"><Mail className="size-4 shrink-0 text-mint" aria-hidden /><a href={`mailto:${c.email}`} className="break-all hover:underline"><bdi dir="ltr">{c.email}</bdi></a></li>
            <li className="flex items-center gap-2"><Globe className="size-4 shrink-0 text-mint" aria-hidden /><span className="text-white/85">{m.footer.website}: <bdi dir="ltr">{c.website}</bdi></span></li>
          </ul>
        </div>
      </Container>
      <div className="border-t border-white/15 py-5 text-center text-xs text-white/70">{fmt(m.footer.rights, { year: new Date().getFullYear() })}</div>
    </footer>
  );
}
