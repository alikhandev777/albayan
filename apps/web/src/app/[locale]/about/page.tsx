import { Container } from "@albayan/ui";
import { getMessages } from "@albayan/i18n";
import { PageHeader } from "@/components/catalogue/page-header";
import { getContent, getSettings } from "@/lib/api.server";
import { list, text } from "@/lib/content";
import { assertLocale, localePath } from "@/lib/locale";
import { buildMetadata } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const settings = await getSettings();
  const locale = assertLocale((await params).locale, settings);
  const blocks = await getContent(["about.company"]);
  return buildMetadata({ settings, locale, path: "/about", title: getMessages(locale).about.title, description: list<string>(blocks, "about.company", "paragraphs", locale)[0] });
}

export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const settings = await getSettings();
  const locale = assertLocale((await params).locale, settings);
  const m = getMessages(locale);
  const blocks = await getContent(["about.company"]);
  const paragraphs = list<string>(blocks, "about.company", "paragraphs", locale);
  const t = (f: string) => text(blocks, "about.company", f, locale);
  return (
    <>
      <PageHeader title={t("title").text || m.about.title} crumbLabel={m.common.breadcrumb} crumbs={[{ label: m.common.home, href: localePath(locale) }, { label: m.about.title }]} />
      <Container className="max-w-4xl space-y-10 py-10">
        <div className="space-y-4 text-lg text-ink/90">{paragraphs.map((p, i) => <p key={i}>{p}</p>)}</div>
        <div className="grid gap-6 md:grid-cols-2">
          {([["visionTitle", "vision"], ["missionTitle", "mission"]] as const).map(([h, b]) =>
            t(b).text ? (
              <section key={b} className="rounded-lg bg-mint p-6">
                <h2 className="mb-2 text-xl font-bold text-navy">{t(h).text}</h2>
                <p className="text-navy/90" lang={t(b).lang}>{t(b).text}</p>
              </section>
            ) : null,
          )}
        </div>
      </Container>
    </>
  );
}
