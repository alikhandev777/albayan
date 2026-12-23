import Link from "next/link";
import { ArrowUpRight, FileUp, Search } from "lucide-react";
import { buttonVariants, Container } from "@albayan/ui";
import { fmt, getMessages } from "@albayan/i18n";
import { PageHeader } from "@/components/catalogue/page-header";
import { BrandMark } from "@/components/marketing/brand-mark";
import { CtaBand } from "@/components/marketing/cta-band";
import { SectionHeading } from "@/components/marketing/section-heading";
import { glyphFor } from "@/components/site/graphics";
import { getBrands, getCategories, getContent, getSettings } from "@/lib/api.server";
import { text } from "@/lib/content";
import { assertLocale, localePath } from "@/lib/locale";
import { buildMetadata } from "@/lib/seo";
import { loc, productCountLabel } from "@/lib/utils";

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
  const k = m.marketing;
  const [blocks, categories, brands] = await Promise.all([getContent(["lab.intro"]), getCategories(true), getBrands()]);
  const intro = text(blocks, "lab.intro", "body", locale, "");
  const top = categories.filter((c) => !c.parentSlug);
  return (
    <>
      <PageHeader title={m.lab.title} crumbLabel={m.common.breadcrumb} eyebrow={k.categoriesEyebrow}
        crumbs={[{ label: m.common.home, href: localePath(locale) }, { label: m.lab.title }]}
        meta={[fmt(k.labHeroBadge, { count: top.length }), fmt(k.brandsCount, { count: brands.length })]}
        actions={
          <>
            <Link href={localePath(locale, "/products")} className={buttonVariants({ variant: "navy", size: "lg" })}><Search className="size-5" aria-hidden />{m.lab.allProducts}</Link>
            <Link href={localePath(locale, "/quote?type=LAB_PRODUCTS")} className={buttonVariants({ variant: "outline", size: "lg" })}><FileUp className="size-5" aria-hidden />{m.home.sendList}</Link>
          </>
        }>
        {intro.text ? <p lang={intro.lang}>{intro.text}</p> : null}
      </PageHeader>

      <Container as="section" className="py-14 lg:py-20">
        <SectionHeading index="01" eyebrow={m.filters.category} title={m.lab.byApplication} body={k.categoriesBody} id="by-app" />
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {top.map((c) => {
            const name = loc(c, "name", locale);
            const desc = loc(c, "description", locale);
            const Icon = glyphFor(c.slug);
            return (
              <li key={c.id} className="lift group relative flex flex-col overflow-hidden rounded-xl border border-line bg-white shadow-card">
                <div aria-hidden className="blueprint relative flex h-32 items-center justify-between overflow-hidden border-b border-line bg-mint-soft px-6">
                  <span className="grid size-14 place-items-center rounded-lg bg-white text-teal shadow-card transition-colors group-hover:bg-teal group-hover:text-white"><Icon className="size-7" strokeWidth={1.6} /></span>
                  <Icon strokeWidth={0.8} className="absolute -bottom-6 end-2 size-36 text-teal/15 transition-transform duration-500 group-hover:-translate-y-2" />
                </div>
                <div className="flex flex-1 flex-col gap-2 p-6">
                  <h3 className="text-lg font-semibold leading-snug text-navy"><Link href={localePath(locale, `/lab-products/${c.slug}`)} className="after:absolute after:inset-0" lang={name.lang}>{name.text}</Link></h3>
                  {desc.text ? <p className="text-sm leading-relaxed text-muted" lang={desc.lang}>{desc.text}</p> : null}
                  <div className="mt-auto flex items-center justify-between pt-4 text-sm">
                    <span className="font-bold text-teal-dark">{c.productCount > 0 ? productCountLabel(m, c.productCount) : null}</span>
                    <span className="inline-flex items-center gap-1 font-bold text-teal">{k.categoryExplore}<ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 rtl:-scale-x-100" aria-hidden /></span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </Container>

      {brands.length > 0 ? (
        <section className="border-y border-line bg-surface-alt py-14 lg:py-20">
          <Container>
            <SectionHeading index="02" eyebrow={m.nav.brands} title={m.lab.byBrand} body={m.home.brandsIntro} id="by-brand" action={{ href: localePath(locale, "/brands"), label: k.brandsRibbonCta }} />
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {brands.map((b) => {
                const name = loc(b, "name", locale);
                return (
                  <li key={b.id} className="lift group relative flex flex-col items-center gap-3 rounded-lg border border-line bg-white p-5 text-center">
                    <BrandMark name={name.text} logo={b.logo} />
                    <Link href={localePath(locale, `/brands/${b.slug}`)} className="text-sm font-semibold text-navy after:absolute after:inset-0 group-hover:text-teal-dark" lang={name.lang}>{name.text}</Link>
                    {b.productCount > 0 ? <span className="text-xs text-muted">{productCountLabel(m, b.productCount)}</span> : null}
                  </li>
                );
              })}
            </ul>
          </Container>
        </section>
      ) : null}

      <CtaBand locale={locale} m={m} settings={settings} />
    </>
  );
}
