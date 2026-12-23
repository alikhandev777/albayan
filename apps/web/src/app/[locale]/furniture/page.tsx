import Link from "next/link";
import { Container, buttonVariants } from "@albayan/ui";
import { getMessages } from "@albayan/i18n";
import { publicCatalogueFurniture } from "@albayan/api-client/fetch";
import { CatalogueImage } from "@/components/catalogue/image";
import { PageHeader } from "@/components/catalogue/page-header";
import { getSettings, tags } from "@/lib/api.server";
import { assertLocale, localePath } from "@/lib/locale";
import { buildMetadata } from "@/lib/seo";
import { loc } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const settings = await getSettings();
  const locale = assertLocale((await params).locale, settings);
  const m = getMessages(locale);
  return buildMetadata({ settings, locale, path: "/furniture", title: m.furniture.title, description: m.furniture.intro });
}

export default async function FurniturePage({ params }: { params: Promise<{ locale: string }> }) {
  const settings = await getSettings();
  const locale = assertLocale((await params).locale, settings);
  const m = getMessages(locale);
  const { items } = await publicCatalogueFurniture(tags("furniture"));
  return (
    <>
      <PageHeader title={m.furniture.title} crumbLabel={m.common.breadcrumb} crumbs={[{ label: m.common.home, href: localePath(locale) }, { label: m.furniture.title }]}>
        <p>{m.furniture.intro}</p>
      </PageHeader>
      <Container className="space-y-8 py-10">
        <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {items.map((f) => {
            const name = loc(f, "name", locale);
            const sum = loc(f, "summary", locale);
            return (
              <li key={f.id} className="relative flex flex-col overflow-hidden rounded-lg border border-line bg-white shadow-card lift group">
                <CatalogueImage image={f.image} kind={f.kind} locale={locale} fallbackAlt={name.text} sizes="(min-width:1024px) 30vw, 90vw" />
                <div className="flex flex-1 flex-col gap-2 p-5">
                  <h2 className="text-xl font-bold text-navy">
                    <Link href={localePath(locale, `/furniture/${f.slug}`)} className="after:absolute after:inset-0" lang={name.lang}>{name.text}</Link>
                  </h2>
                  <p className="line-clamp-4 text-sm text-muted" lang={sum.lang}>{sum.text}</p>
                </div>
              </li>
            );
          })}
        </ul>
        <Link href={localePath(locale, "/quote?type=FURNITURE_PROJECT")} className={buttonVariants({ size: "lg" })}>{m.furniture.planYourSpace}</Link>
      </Container>
    </>
  );
}
