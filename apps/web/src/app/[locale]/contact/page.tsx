import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { Container, buttonVariants } from "@albayan/ui";
import { getMessages } from "@albayan/i18n";
import { whatsappLink } from "@albayan/validation";
import { PageHeader } from "@/components/catalogue/page-header";
import { ContactForm } from "@/components/site/contact-form";
import { getSettings } from "@/lib/api.server";
import { assertLocale, localePath } from "@/lib/locale";
import { buildMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const settings = await getSettings();
  const locale = assertLocale((await params).locale, settings);
  const m = getMessages(locale);
  return buildMetadata({ settings, locale, path: "/contact", title: m.contact.title, description: m.contact.intro });
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const settings = await getSettings();
  const locale = assertLocale((await params).locale, settings);
  const m = getMessages(locale);
  const c = settings.contact;
  const starter = (locale === "ar" ? settings.whatsappStarterAr : null) ?? settings.whatsappStarterEn;
  const wa = whatsappLink(c.whatsapp, starter);
  return (
    <>
      <PageHeader title={m.contact.title} crumbLabel={m.common.breadcrumb} crumbs={[{ label: m.common.home, href: localePath(locale) }, { label: m.contact.title }]}><p>{m.contact.intro}</p></PageHeader>
      <Container className="grid gap-12 py-10 lg:grid-cols-2">
        <section aria-labelledby="ct-details" className="space-y-6">
          <h2 id="ct-details" className="sr-only">{m.contact.title}</h2>
          <address className="space-y-5 not-italic">
            <p className="flex gap-3"><MapPin className="mt-1 size-5 shrink-0 text-teal" aria-hidden /><span><span className="block font-semibold text-navy">{m.contact.address}</span>{c.addressEn}</span></p>
            <p className="flex gap-3"><Phone className="mt-1 size-5 shrink-0 text-teal" aria-hidden />
              <span><span className="block font-semibold text-navy">{m.contact.callOrWhatsapp}</span>
                {c.contactPerson ? <span className="block text-muted">{c.contactPerson}</span> : null}
                <a href={`tel:${c.phone}`} className="font-semibold text-teal underline"><bdi dir="ltr">{c.phone}</bdi></a></span></p>
            <p className="flex gap-3"><Mail className="mt-1 size-5 shrink-0 text-teal" aria-hidden /><span><span className="block font-semibold text-navy">{m.contact.email}</span><a href={`mailto:${c.email}`} className="break-all font-semibold text-teal underline"><bdi dir="ltr">{c.email}</bdi></a></span></p>
            {c.businessHoursEn ? <p><span className="block font-semibold text-navy">{m.contact.hours}</span>{c.businessHoursEn}</p> : null}
          </address>
          <div className="flex flex-wrap gap-3">
            <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonVariants({ size: "lg" })}><MessageCircle className="size-5" aria-hidden />{m.contact.openWhatsapp}</a>
            {c.mapUrl ? <a href={c.mapUrl} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", size: "lg" })}>{m.contact.openMap}</a> : null}
          </div>
        </section>
        <section aria-labelledby="ct-form"><h2 id="ct-form" className="mb-4 text-2xl font-bold text-navy">{m.contact.send}</h2><ContactForm privacyNoticeVersion={settings.privacyNoticeVersion} whatsappHref={wa} /></section>
      </Container>
    </>
  );
}
