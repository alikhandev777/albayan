import { Container } from "@albayan/ui";
import { getMessages } from "@albayan/i18n";
import { whatsappLink } from "@albayan/validation";
import { RfqWizard } from "@/components/quote/rfq-wizard";
import { PageHeader } from "@/components/catalogue/page-header";
import { getContent, getSettings } from "@/lib/api.server";
import { text } from "@/lib/content";
import { assertLocale, localePath } from "@/lib/locale";
import { RFQ_TYPES, type RfqTypeValue } from "@/lib/rfq-form";
import { buildMetadata } from "@/lib/seo";
import { one } from "@/lib/utils";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props) {
  const settings = await getSettings();
  const locale = assertLocale((await params).locale, settings);
  const m = getMessages(locale);
  return buildMetadata({ settings, locale, path: "/quote", title: m.quote.title, description: m.quote.pageIntro });
}

export default async function QuotePage({ params, searchParams }: Props) {
  const settings = await getSettings();
  const locale = assertLocale((await params).locale, settings);
  const m = getMessages(locale);
  const sp = await searchParams;
  const requested = one(sp.type);
  const initialType: RfqTypeValue = (RFQ_TYPES as readonly string[]).includes(requested ?? "") ? (requested as RfqTypeValue) : "LAB_PRODUCTS";
  const blocks = await getContent(["rfq.copy"]);
  const intro = text(blocks, "rfq.copy", "intro", locale, m.quote.pageIntro);
  const starter = (locale === "ar" ? settings.whatsappStarterAr : null) ?? settings.whatsappStarterEn;
  return (
    <>
      <PageHeader title={text(blocks, "rfq.copy", "title", locale, m.quote.title).text} crumbLabel={m.common.breadcrumb} crumbs={[{ label: m.common.home, href: localePath(locale) }, { label: m.quote.title }]}>
        <p lang={intro.lang}>{intro.text}</p>
      </PageHeader>
      <Container className="max-w-4xl py-10">
        <RfqWizard
          initialType={initialType}
          prefill={{ ...(one(sp.room) ? { roomType: one(sp.room) as string } : {}), ...(one(sp.code) ? { code: one(sp.code) as string } : {}), ...(one(sp.brand) ? { brand: one(sp.brand) as string } : {}) }}
          privacyNoticeVersion={settings.privacyNoticeVersion}
          whatsappHref={whatsappLink(settings.contact.whatsapp, starter)}
        />
      </Container>
    </>
  );
}
