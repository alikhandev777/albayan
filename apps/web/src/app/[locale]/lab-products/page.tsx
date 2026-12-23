import Link from "next/link";
import { Container } from "@albayan/ui";
import { getMessages } from "@albayan/i18n";
import { PageHeader } from "@/components/catalogue/page-header";
import { getBrands, getCategories, getContent, getSettings } from "@/lib/api.server";
import { text } from "@/lib/content";
import { assertLocale, localePath } from "@/lib/locale";
import { buildMetadata } from "@/lib/seo";
import { loc } from "@/lib/utils";
import { glyphFor } from "@/components/site/graphics";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const settings = await getSettings();
  const locale = assertLocale((await params).locale, settings);
  const m = getMessages(locale);
  return buildMetadata({ settings, locale, path: "/lab-products", title: m.lab.title, description: text(await getContent(["lab.intro"]), "lab.intro", "body", locale).text });
}

export default async function LabProductsPage({ params }: { params: Promise<{ locale: string }> }) {
  const settings = await getSettings();
  const locale = assertLocale((await params).locale, settings);
  const m = getMessages(locale);
  const [blocks, categories, brands] = await Promise.all([getContent(["lab.intro"]), getCategories(true), getBrands()]);
  const intro = text(blocks, "lab.intro", "body", locale, "");
  return (
    <>
      <PageHeader crumbLabel={m.common.breadcrumb} title={m.lab.title} crumbs={[{ label: m.common.home, href: localePath(locale) }, { label: m.lab.title }]}>
        {intro.text ? <p lang={intro.lang}>{intro.text}</p> : null}
      </PageHeader>
      <Container className="space-y-14 py-10">
        <section aria-labelledby="by-app">
          <h2 id="by-app" className="mb-5 text-2xl font-bold text-navy">{m.lab.byApplication}</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {categories.filter((c) => !c.parentSlug).map((c) => {
              const name = loc(c, "name", locale);
              const desc = loc(c, "description", locale);
              const Icon = glyphFor(c.slug);
              return (
                <li key={c.id} className="lift group relative flex gap-4 rounded-lg border border-line bg-white p-5 shadow-card">
                  <span className="grid size-12 shrink-0 place-items-center rounded-md bg-mint text-teal transition-colors group-hover:bg-teal group-hover:text-white"><Icon className="size-6" strokeWidth={1.7} aria-hidden /></span>
                  <div><h3 className="text-lg font-semibold leading-snug text-navy"><Link href={localePath(locale, `/lab-products/${c.slug}`)} className="after:absolute after:inset-0" lang={name.lang}>{name.text}</Link></h3>
                  <p className="mt-1 text-sm text-muted" lang={desc.lang}>{desc.text}</p></div>
                </li>
              );
            })}
          </ul>
        </section>
        <section aria-labelledby="by-brand">
          <h2 id="by-brand" className="mb-5 text-2xl font-bold text-navy">{m.lab.byBrand}</h2>
          <ul className="flex flex-wrap gap-3">
            {brands.map((b) => (
              <li key={b.id}><Link href={localePath(locale, `/brands/${b.slug}`)} className="inline-flex rounded-full border border-navy/25 px-4 py-2 text-sm font-semibold text-navy hover:bg-mint" lang={loc(b, "name", locale).lang}>{loc(b, "name", locale).text}</Link></li>
            ))}
          </ul>
        </section>
        <p><Link href={localePath(locale, "/products")} className="font-semibold text-teal underline">{m.lab.allProducts}</Link></p>
      </Container>
    </>
  );
}
