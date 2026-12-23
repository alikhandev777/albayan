import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Alert, Badge, Container, buttonVariants } from "@albayan/ui";
import { getMessages } from "@albayan/i18n";
import { ApiError } from "@albayan/api-client";
import { publicCatalogueProject } from "@albayan/api-client/fetch";
import { PageHeader } from "@/components/catalogue/page-header";
import { getSettings, tags } from "@/lib/api.server";
import { assertLocale, localePath } from "@/lib/locale";
import { buildMetadata } from "@/lib/seo";
import { loc, qs } from "@/lib/utils";

import { slugParams } from "@/lib/static-params";

export const generateStaticParams = () => slugParams("projects");

type Props = { params: Promise<{ locale: string; slug: string }> };

async function load(slug: string) {
  try {
    return await publicCatalogueProject(slug, tags("projects", `project:${slug}`));
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
}

export async function generateMetadata({ params }: Props) {
  const { locale: raw, slug } = await params;
  const settings = await getSettings();
  const locale = assertLocale(raw, settings);
  const p = await load(slug);
  return buildMetadata({
    settings, locale, path: `/projects/${slug}`,
    title: loc(p, "seoTitle", locale).text || loc(p, "title", locale).text,
    description: loc(p, "seoDescription", locale).text || loc(p, "requirementSummary", locale).text,
    image: p.image?.url, canonicalOverride: p.canonicalOverride,
  });
}

export default async function ProjectPage({ params }: Props) {
  const { locale: raw, slug } = await params;
  const settings = await getSettings();
  const locale = assertLocale(raw, settings);
  const m = getMessages(locale);
  const p = await load(slug);
  const title = loc(p, "title", locale);
  const blocks = [["requirementSummary", m.projects.requirement], ["scope", m.projects.scope], ["materials", m.projects.materials]] as const;
  const groups = [["FINISHED", m.projects.finishedViews], ["DRAWING", m.projects.drawings], ["DETAIL", m.projects.details], ["BEFORE", m.projects.before]] as const;
  return (
    <>
      <PageHeader title={title.text} titleLang={title.lang} crumbLabel={m.common.breadcrumb} crumbs={[{ label: m.common.home, href: localePath(locale) }, { label: m.projects.title, href: localePath(locale, "/projects") }, { label: title.text }]}>
        <p className="flex flex-wrap items-center gap-3 text-base">
          <Badge tone={p.kind === "COMPLETED" ? "success" : "warning"}>{p.kind === "COMPLETED" ? m.projects.completed : m.projects.concept}</Badge>
          <span>{[p.city, p.roomType].filter(Boolean).join(" · ")}</span>
        </p>
      </PageHeader>
      <Container className="space-y-10 py-10">
        {p.kind === "CONCEPT" ? <Alert tone="warning">{m.projects.conceptNote}</Alert> : null}
        <div className="grid gap-6 md:grid-cols-3">
          {blocks.map(([field, label]) => {
            const v = loc(p, field, locale);
            return v.text ? (
              <section key={field} className="rounded-lg border border-line p-5">
                <h2 className="mb-2 text-lg font-bold text-navy">{label}</h2>
                <p className="whitespace-pre-line text-muted" lang={v.lang}>{v.text}</p>
              </section>
            ) : null;
          })}
        </div>
        {groups.map(([role, label]) => {
          const imgs = p.media.filter((i) => i.role === role);
          return imgs.length ? (
            <section key={role} aria-label={label}>
              <h2 className="mb-3 text-2xl font-bold text-navy">{label}</h2>
              <ul className="grid gap-4 sm:grid-cols-2">
                {imgs.map((i) => (
                  <li key={i.url} className="relative aspect-[4/3] overflow-hidden rounded-lg border border-line bg-mint">
                    <Image src={i.url} alt={(locale === "ar" ? i.altAr : null) ?? i.altEn ?? title.text} fill sizes="(min-width:640px) 45vw, 95vw" className="object-cover" />
                  </li>
                ))}
              </ul>
            </section>
          ) : null;
        })}
        <Link href={localePath(locale, `/quote${qs({ type: "FURNITURE_PROJECT", room: p.roomType ?? undefined })}`)} className={buttonVariants({ size: "lg" })}>{m.projects.askSimilar}</Link>
      </Container>
    </>
  );
}
