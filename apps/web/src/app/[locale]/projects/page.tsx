import Link from "next/link";
import { Armchair } from "lucide-react";
import { Badge, Container, EmptyState, buttonVariants, cn } from "@albayan/ui";
import { getMessages } from "@albayan/i18n";
import { publicCatalogueFurniture, publicCatalogueProjects } from "@albayan/api-client/fetch";
import { CatalogueImage } from "@/components/catalogue/image";
import { PageHeader } from "@/components/catalogue/page-header";
import { Pager } from "@/components/catalogue/pager";
import { getContent, getSettings, tags } from "@/lib/api.server";
import { text } from "@/lib/content";
import { assertLocale, localePath } from "@/lib/locale";
import { buildMetadata } from "@/lib/seo";
import { intParam, loc, one, qs } from "@/lib/utils";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props) {
  const settings = await getSettings();
  const locale = assertLocale((await params).locale, settings);
  return buildMetadata({ settings, locale, path: "/projects", title: getMessages(locale).projects.title });
}

const chip = (on: boolean) => cn("rounded-full border px-3 py-1.5 text-sm font-semibold", on ? "border-teal bg-teal text-white" : "border-navy/25 text-navy hover:bg-mint");

export default async function ProjectsPage({ params, searchParams }: Props) {
  const settings = await getSettings();
  const locale = assertLocale((await params).locale, settings);
  const m = getMessages(locale);
  const sp = await searchParams;
  const category = one(sp.category);
  const page = intParam(sp.page);
  const [result, furniture, blocks] = await Promise.all([
    publicCatalogueProjects({ category, page, pageSize: 12 } as never, tags("projects")),
    publicCatalogueFurniture(tags("furniture")),
    getContent(["projects.intro"]),
  ]);
  const intro = text(blocks, "projects.intro", "body", locale, "");
  const askSimilar = text(blocks, "projects.intro", "cta", locale, m.projects.askSimilar).text;
  return (
    <>
      <PageHeader title={m.projects.title} crumbLabel={m.common.breadcrumb} crumbs={[{ label: m.common.home, href: localePath(locale) }, { label: m.projects.title }]}>
        {intro.text ? <p lang={intro.lang}>{intro.text}</p> : null}
      </PageHeader>
      <Container className="space-y-8 py-10">
        {furniture.items.length > 0 ? (
          <nav aria-label={m.furniture.title}>
            <ul className="flex flex-wrap gap-2">
              <li><Link href={localePath(locale, "/projects")} aria-current={!category ? "true" : undefined} className={chip(!category)}>{m.projects.allCategories}</Link></li>
              {furniture.items.map((f) => (
                <li key={f.id}><Link href={localePath(locale, `/projects${qs({ category: f.slug })}`)} aria-current={category === f.slug ? "true" : undefined} className={chip(category === f.slug)}>{loc(f, "name", locale).text}</Link></li>
              ))}
            </ul>
          </nav>
        ) : null}
        {result.items.length === 0 ? (
          <EmptyState icon={<Armchair className="size-12" />} title={m.projects.title} action={<Link href={localePath(locale, "/quote?type=FURNITURE_PROJECT")} className={buttonVariants()}>{m.furniture.planYourSpace}</Link>}>
            {m.projects.empty}
          </EmptyState>
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {result.items.map((p) => {
              const t = loc(p, "title", locale);
              return (
                <li key={p.id} className="relative flex flex-col overflow-hidden rounded-lg border border-line bg-white shadow-card lift group">
                  <CatalogueImage image={p.image} locale={locale} fallbackAlt={t.text} sizes="(min-width:1024px) 30vw, 90vw" kind="HOME" />
                  <div className="space-y-2 p-5">
                    <Badge tone={p.kind === "COMPLETED" ? "success" : "warning"}>{p.kind === "COMPLETED" ? m.projects.completed : m.projects.concept}</Badge>
                    <h2 className="text-lg font-semibold text-navy"><Link href={localePath(locale, `/projects/${p.slug}`)} className="after:absolute after:inset-0" lang={t.lang}>{t.text}</Link></h2>
                    <p className="text-sm text-muted">{[p.city, p.roomType].filter(Boolean).join(" · ")}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <Pager page={result.page} totalPages={result.totalPages} m={m} hrefFor={(p) => localePath(locale, `/projects${qs({ category, page: p > 1 ? p : undefined })}`)} />
        <Link href={localePath(locale, "/quote?type=FURNITURE_PROJECT")} className={buttonVariants({ variant: "outline" })}>{askSimilar}</Link>
      </Container>
    </>
  );
}
