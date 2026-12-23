import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container } from "@albayan/ui";
import { fmt, getMessages } from "@albayan/i18n";
import { PageHeader } from "@/components/catalogue/page-header";
import { BrandMark } from "@/components/marketing/brand-mark";
import { CtaBand } from "@/components/marketing/cta-band";
import { getBrands, getSettings } from "@/lib/api.server";
import { assertLocale, localePath } from "@/lib/locale";
import { buildMetadata } from "@/lib/seo";
import { loc, productCountLabel } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const settings = await getSettings();
  const locale = assertLocale((await params).locale, settings);
  return buildMetadata({ settings, locale, path: "/brands", title: getMessages(locale).brands.title, description: getMessages(locale).home.brandsIntro });
}

export default async function BrandsPage({ params }: { params: Promise<{ locale: string }> }) {
  const settings = await getSettings();
  const locale = assertLocale((await params).locale, settings);
  const m = getMessages(locale);
  const brands = await getBrands();
  return (
    <>
      <PageHeader title={m.brands.title} crumbLabel={m.common.breadcrumb} eyebrow={m.marketing.brandsRibbon}
        crumbs={[{ label: m.common.home, href: localePath(locale) }, { label: m.brands.title }]}
        meta={[fmt(m.marketing.brandsCount, { count: brands.length })]}>
        <p>{m.marketing.brandsHeroBody}</p>
      </PageHeader>
      <Container className="py-14 lg:py-20">
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {brands.map((b) => {
            const name = loc(b, "name", locale);
            const desc = loc(b, "description", locale);
            return (
              <li key={b.id} className="lift group relative flex flex-col rounded-xl border border-line bg-white shadow-card">
                <div className="blueprint flex h-28 items-center justify-between gap-5 rounded-t-xl border-b border-line bg-mint-soft px-6">
                  <BrandMark name={name.text} logo={b.logo} size={b.logo ? "lg" : "md"} />
                  {b.productCount > 0 ? <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-teal-dark shadow-card">{productCountLabel(m, b.productCount)}</span> : null}
                </div>
                <div className="flex flex-1 flex-col gap-3 p-6">
                  <h2 className="text-xl font-bold text-navy">
                    <Link href={localePath(locale, `/brands/${b.slug}`)} className="after:absolute after:inset-0 group-hover:text-teal-dark" lang={name.lang}>{name.text}</Link>
                  </h2>
                  <p className="line-clamp-4 text-sm leading-relaxed text-muted" lang={desc.lang}>{desc.text}</p>
                  <div className="mt-auto flex items-center justify-end border-t border-dashed border-line pt-4 text-sm">
                    <span className="inline-flex items-center gap-1 font-bold text-teal">{m.marketing.brandViewProducts}<ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5" aria-hidden /></span>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </Container>
      <CtaBand locale={locale} m={m} settings={settings} />
    </>
  );
}
