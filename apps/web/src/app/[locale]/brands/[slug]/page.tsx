import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { Alert, Container, buttonVariants } from "@albayan/ui";
import { fmt, getMessages } from "@albayan/i18n";
import { ApiError } from "@albayan/api-client";
import { publicCatalogueBrand, publicCatalogueProducts } from "@albayan/api-client/fetch";
import { NoResults } from "@/components/catalogue/no-results";
import { PageHeader } from "@/components/catalogue/page-header";
import { Pager } from "@/components/catalogue/pager";
import { ProductGrid } from "@/components/catalogue/product-grid";
import { getSettings, tags } from "@/lib/api.server";
import { assertLocale, localePath } from "@/lib/locale";
import { buildMetadata } from "@/lib/seo";
import { intParam, loc, qs } from "@/lib/utils";

type Props = { params: Promise<{ locale: string; slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

async function load(slug: string) {
  try {
    return await publicCatalogueBrand(slug, tags("brands", `brand:${slug}`));
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
}

export async function generateMetadata({ params }: Props) {
  const { locale: raw, slug } = await params;
  const settings = await getSettings();
  const locale = assertLocale(raw, settings);
  const b = await load(slug);
  const name = loc(b, "name", locale);
  return buildMetadata({
    settings, locale, path: `/brands/${slug}`,
    title: loc(b, "seoTitle", locale).text || fmt(getMessages(locale).brands.productsBy, { brand: name.text }),
    description: loc(b, "seoDescription", locale).text || loc(b, "description", locale).text,
    image: b.logo?.url, canonicalOverride: b.canonicalOverride,
  });
}

export default async function BrandPage({ params, searchParams }: Props) {
  const { locale: raw, slug } = await params;
  const settings = await getSettings();
  const locale = assertLocale(raw, settings);
  const m = getMessages(locale);
  const page = intParam((await searchParams).page);
  const [b, result] = await Promise.all([load(slug), publicCatalogueProducts({ brand: slug, page, pageSize: 24 } as never, tags("products", "brands", `brand:${slug}`))]);
  const name = loc(b, "name", locale);
  const desc = loc(b, "description", locale);
  const claim = loc(b, "approvedClaim", locale);
  return (
    <>
      <PageHeader title={name.text} titleLang={name.lang} crumbLabel={m.common.breadcrumb} crumbs={[{ label: m.common.home, href: localePath(locale) }, { label: m.brands.title, href: localePath(locale, "/brands") }, { label: name.text }]} />
      <Container className="space-y-10 py-10">
        <section className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-start">
          <div className="max-w-3xl space-y-4">
            <h2 className="text-xl font-bold text-navy">{m.brands.coverage}</h2>
            <p className="text-lg text-ink/90" lang={desc.lang}>{desc.text}</p>
            {claim.text ? <Alert tone="info"><span lang={claim.lang}>{claim.text}</span></Alert> : null}
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href={localePath(locale, `/quote${qs({ type: "LAB_PRODUCTS", brand: name.text })}`)} className={buttonVariants({ variant: "primary", size: "lg" })}>
              {fmt(m.brands.requestBrandQuote, { brand: name.text })}
            </Link>
            {b.manufacturerCatalogueUrl ? (
              <a href={b.manufacturerCatalogueUrl} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", size: "lg" })}>
                {m.product.manufacturerCatalogue}<ExternalLink className="size-4" aria-hidden />
              </a>
            ) : null}
          </div>
        </section>
        {b.categories.length > 0 ? (
          <nav aria-label={m.brands.relatedCategories}>
            <ul className="flex flex-wrap gap-2">
              {b.categories.map((c) => (
                <li key={c.slug}>
                  <Link href={localePath(locale, `/products${qs({ brand: slug, category: c.slug })}`)} className="rounded-full border border-navy/25 px-3 py-1.5 text-sm font-semibold text-navy hover:bg-mint" lang={loc(c, "name", locale).lang}>
                    {loc(c, "name", locale).text}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
        <section aria-labelledby="brand-products" className="space-y-6">
          <h2 id="brand-products" className="text-2xl font-bold text-navy">{fmt(m.brands.productsBy, { brand: name.text })}</h2>
          {result.items.length === 0 ? (
            <NoResults locale={locale} m={{ ...m, lab: { ...m.lab, noProductsInCategory: m.brands.noProducts } }} />
          ) : (
            <ProductGrid items={result.items} locale={locale} m={m} />
          )}
          <Pager page={result.page} totalPages={result.totalPages} m={m} hrefFor={(p) => `${localePath(locale, `/brands/${slug}`)}${qs({ page: p > 1 ? p : undefined })}`} />
        </section>
      </Container>
    </>
  );
}
