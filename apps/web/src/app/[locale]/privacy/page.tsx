import { Alert, Container } from "@albayan/ui";
import { getMessages } from "@albayan/i18n";
import { PageHeader } from "@/components/catalogue/page-header";
import { getContent, getSettings } from "@/lib/api.server";
import { text } from "@/lib/content";
import { assertLocale, localePath } from "@/lib/locale";
import { buildMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const settings = await getSettings();
  const locale = assertLocale((await params).locale, settings);
  return buildMetadata({ settings, locale, path: "/privacy", title: getMessages(locale).footer.privacy });
}

/** Shows ONLY business-approved text. No legal wording is invented in code. */
export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
  const settings = await getSettings();
  const locale = assertLocale((await params).locale, settings);
  const m = getMessages(locale);
  const body = text(await getContent(["privacy.notice"]), "privacy.notice", "body", locale);
  return (
    <>
      <PageHeader title={m.footer.privacy} crumbLabel={m.common.breadcrumb} crumbs={[{ label: m.common.home, href: localePath(locale) }, { label: m.footer.privacy }]} />
      <Container className="max-w-3xl py-10">
        {body.text ? (
          <div className="whitespace-pre-line text-lg" lang={body.lang}>{body.text}</div>
        ) : (
          <Alert tone="info">{m.footer.privacy}: {settings.contact.email}</Alert>
        )}
      </Container>
    </>
  );
}
