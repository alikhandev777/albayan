import Link from "next/link";
import { Container } from "@albayan/ui";
import { fmt, getMessages } from "@albayan/i18n";
import { PageHeader } from "@/components/catalogue/page-header";
import { getBrands, getSettings } from "@/lib/api.server";
import { assertLocale, localePath } from "@/lib/locale";
import { buildMetadata } from "@/lib/seo";
import { loc } from "@/lib/utils";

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
      <PageHeader title={m.brands.title} crumbLabel={m.common.breadcrumb} crumbs={[{ label: m.common.home, href: localePath(locale) }, { label: m.brands.title }]}>
        <p>{m.home.brandsIntro}</p>
      </PageHeader>
      <Container className="py-10">
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {brands.map((b) => {
            const name = loc(b, "name", locale);
            const desc = loc(b, "description", locale);
            return (
              <li key={b.id} className="relative flex flex-col gap-3 rounded-lg border border-line bg-white p-6 shadow-card lift group">
                <h2 className="text-xl font-bold text-navy">
                  <Link href={localePath(locale, `/brands/${b.slug}`)} className="after:absolute after:inset-0" lang={name.lang}>{name.text}</Link>
                </h2>
                <p className="line-clamp-4 text-sm text-muted" lang={desc.lang}>{desc.text}</p>
                {b.productCount > 0 ? <p className="mt-auto text-sm font-semibold text-teal-dark">{fmt(m.lab.productCount, { count: b.productCount })}</p> : null}
              </li>
            );
          })}
        </ul>
      </Container>
    </>
  );
}
