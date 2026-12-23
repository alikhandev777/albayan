import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, Container, buttonVariants } from "@albayan/ui";
import { getMessages, pickContent } from "@albayan/i18n";
import { ApiError } from "@albayan/api-client";
import { publicCatalogueFurnitureOne, publicCatalogueProjects } from "@albayan/api-client/fetch";
import { CatalogueImage } from "@/components/catalogue/image";
import { PageHeader } from "@/components/catalogue/page-header";
import { getSettings, tags } from "@/lib/api.server";
import { assertLocale, localePath } from "@/lib/locale";
import { buildMetadata } from "@/lib/seo";
import { loc, qs } from "@/lib/utils";

import { slugParams } from "@/lib/static-params";

export const generateStaticParams = () => slugParams("furniture");

type Props = { params: Promise<{ locale: string; slug: string }> };
type Section = { title: string; body: string; example?: boolean };

async function load(slug: string) {
  try {
    return await publicCatalogueFurnitureOne(slug, tags("furniture", `furniture:${slug}`));
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
}

export async function generateMetadata({ params }: Props) {
  const { locale: raw, slug } = await params;
  const settings = await getSettings();
  const locale = assertLocale(raw, settings);
  const f = await load(slug);
  return buildMetadata({
    settings, locale, path: `/furniture/${slug}`,
    title: loc(f, "seoTitle", locale).text || loc(f, "name", locale).text,
    description: loc(f, "seoDescription", locale).text || loc(f, "summary", locale).text,
    image: f.image?.url, canonicalOverride: f.canonicalOverride,
  });
}

export default async function FurnitureDetailPage({ params }: Props) {
  const { locale: raw, slug } = await params;
  const settings = await getSettings();
  const locale = assertLocale(raw, settings);
  const m = getMessages(locale);
  const [f, projects] = await Promise.all([load(slug), publicCatalogueProjects({ category: slug, pageSize: 3 } as never, tags("projects", "furniture"))]);
  const name = loc(f, "name", locale);
  const sum = loc(f, "summary", locale);
  const content = { en: f.contentEn, ar: f.contentAr };
  const sections = (pickContent(content, "sections", locale) as Section[] | undefined) ?? [];
  const cta = (pickContent(content, "cta", locale) as string | undefined) ?? m.furniture.planYourSpace;
  const prompt = pickContent(content, "enquiryPrompt", locale) as string | undefined;
  const example = pickContent(content, "exampleEnquiry", locale) as string | undefined;
  const process = (pickContent(content, "process", locale) as string[] | undefined) ?? [];
  const start = localePath(locale, `/quote${qs({ type: "FURNITURE_PROJECT", room: name.text })}`);
  return (
    <>
      <PageHeader title={name.text} titleLang={name.lang} crumbLabel={m.common.breadcrumb} crumbs={[{ label: m.common.home, href: localePath(locale) }, { label: m.furniture.title, href: localePath(locale, "/furniture") }, { label: name.text }]}>
        <p lang={sum.lang}>{sum.text}</p>
      </PageHeader>
      <Container className="space-y-12 py-10">
        <div><Link href={start} className={buttonVariants({ size: "lg" })}>{cta}</Link></div>
        {f.image ? <CatalogueImage image={f.image} locale={locale} fallbackAlt={name.text} sizes="(min-width:1024px) 60vw, 95vw" className="max-w-3xl rounded-lg" /> : null}
        {sections.length > 0 ? (
          <section aria-labelledby="opts">
            <h2 id="opts" className="mb-5 text-2xl font-bold text-navy">{m.furniture.options}</h2>
            <dl className="grid gap-4 md:grid-cols-2">
              {sections.map((s) => (
                <div key={s.title} className="rounded-lg border border-line bg-white p-5 shadow-card">
                  <dt className="mb-1 flex flex-wrap items-center gap-2 text-lg font-semibold text-navy">
                    {s.title}
                    {s.example ? <span className="rounded-full bg-mint px-2 py-0.5 text-xs font-semibold text-teal-dark">{m.furniture.exampleOption}</span> : null}
                  </dt>
                  <dd className="text-muted">{s.body}</dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}
        {prompt ? (
          <section aria-labelledby="send">
            <h2 id="send" className="mb-2 text-2xl font-bold text-navy">{m.furniture.whatToSend}</h2>
            <p className="max-w-3xl text-lg text-ink/90">{prompt}</p>
          </section>
        ) : null}
        {example ? (
          <section aria-labelledby="ex">
            <h2 id="ex" className="mb-3 text-2xl font-bold text-navy">{m.furniture.exampleEnquiry}</h2>
            <blockquote className="max-w-3xl border-s-4 border-teal bg-mint p-5 text-lg italic text-navy">“{example}”</blockquote>
          </section>
        ) : null}
        {process.length > 0 ? (
          <section aria-labelledby="proc">
            <h2 id="proc" className="mb-4 text-2xl font-bold text-navy">{m.furniture.howItWorks}</h2>
            <ol className="grid gap-3 md:grid-cols-5">
              {process.map((p, i) => (
                <li key={i} className="rounded-lg border border-line bg-surface-alt p-4 text-sm">
                  <span className="mb-2 grid size-8 place-items-center rounded-full bg-teal font-bold text-white" aria-hidden>{i + 1}</span>
                  {p}
                </li>
              ))}
            </ol>
          </section>
        ) : null}
        {projects.items.length > 0 ? (
          <section aria-labelledby="rp">
            <h2 id="rp" className="mb-4 text-2xl font-bold text-navy">{m.furniture.relatedProjects}</h2>
            <ul className="grid gap-4 sm:grid-cols-3">
              {projects.items.map((p) => (
                <li key={p.id}><Link className="font-semibold text-teal underline" href={localePath(locale, `/projects/${p.slug}`)}>{loc(p, "title", locale).text}</Link></li>
              ))}
            </ul>
          </section>
        ) : null}
        <Alert tone="info">{m.quote.service.note}</Alert>
      </Container>
    </>
  );
}
