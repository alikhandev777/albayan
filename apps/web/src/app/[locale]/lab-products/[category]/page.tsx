import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@albayan/ui";
import { fmt, getMessages } from "@albayan/i18n";
import { publicCatalogueCategory, publicCatalogueFacets, publicCatalogueProducts } from "@albayan/api-client/fetch";
import { ApiError } from "@albayan/api-client";
import { FilterPanel } from "@/components/catalogue/filter-panel";
import { NoResults } from "@/components/catalogue/no-results";
import { PageHeader } from "@/components/catalogue/page-header";
import { Pager } from "@/components/catalogue/pager";
import { ProductGrid } from "@/components/catalogue/product-grid";
import { getSettings, tags } from "@/lib/api.server";
import { assertLocale, localePath } from "@/lib/locale";
import { buildMetadata } from "@/lib/seo";
import { intParam, loc, one, productCountLabel, qs } from "@/lib/utils";

type Props = { params: Promise<{ locale: string; category: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

async function load(slug: string) {
  try {
    return await publicCatalogueCategory(slug, tags("categories", `category:${slug}`));
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
}

export async function generateMetadata({ params }: Props) {
  const { locale: raw, category } = await params;
  const settings = await getSettings();
  const locale = assertLocale(raw, settings);
  const c = await load(category);
  const name = loc(c, "name", locale);
  const seoTitle = loc(c, "seoTitle", locale);
  return buildMetadata({ settings, locale, path: `/lab-products/${category}`, title: seoTitle.text || name.text, description: loc(c, "seoDescription", locale).text || loc(c, "description", locale).text, canonicalOverride: c.canonicalOverride });
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { locale: raw, category } = await params;
  const sp = await searchParams;
  const settings = await getSettings();
  const locale = assertLocale(raw, settings);
  const m = getMessages(locale);
  const page = intParam(sp.page);
  const current = { brand: one(sp.brand), sterility: one(sp.sterility), material: one(sp.material), category };
  const [c, result, facets] = await Promise.all([
    load(category),
    publicCatalogueProducts({ ...current, page, pageSize: 24 } as never, tags("products", "categories", `category:${category}`)),
    publicCatalogueFacets({ ...current } as never, tags("products", "categories")),
  ]);
  const name = loc(c, "name", locale);
  const desc = loc(c, "description", locale);
  const base = localePath(locale, `/lab-products/${category}`);
  return (
    <>
      <PageHeader title={name.text} titleLang={name.lang} crumbLabel={m.common.breadcrumb} eyebrow={m.lab.title}
        meta={result.total > 0 ? [productCountLabel(m, result.total)] : []}
        crumbs={[{ label: m.common.home, href: localePath(locale) }, { label: m.lab.title, href: localePath(locale, "/lab-products") }, ...c.ancestors.map((a) => ({ label: loc(a, "name", locale).text, href: localePath(locale, `/lab-products/${a.slug}`) })), { label: name.text }]}>
        {desc.text ? <p lang={desc.lang}>{desc.text}</p> : null}
      </PageHeader>
      <Container className="grid gap-8 py-10 lg:grid-cols-[16rem_1fr]">
        <FilterPanel facets={{ ...facets, categories: [] }} current={{ brand: current.brand, sterility: current.sterility, material: current.material }} basePath={base} locale={locale} m={m} />
        <div className="flex min-h-[70vh] flex-col space-y-6">
          {c.children.length > 0 ? (
            <nav aria-label={m.lab.subcategories}>
              <ul className="flex flex-wrap gap-2">
                {c.children.map((ch) => <li key={ch.id}><Link href={localePath(locale, `/lab-products/${ch.slug}`)} className="rounded-full border border-navy/25 px-3 py-1.5 text-sm font-semibold text-navy hover:bg-mint" lang={loc(ch, "name", locale).lang}>{loc(ch, "name", locale).text}</Link></li>)}
              </ul>
            </nav>
          ) : null}
          <p className="text-sm text-muted" aria-live="polite">{fmt(m.filters.showing, { count: result.total })}</p>
          {result.items.length === 0 ? <NoResults locale={locale} m={m} /> : <ProductGrid items={result.items} locale={locale} m={m} />}
          <Pager page={result.page} totalPages={result.totalPages} m={m} hrefFor={(p) => `${base}${qs({ brand: current.brand, sterility: current.sterility, material: current.material, page: p > 1 ? p : undefined })}`} />
        </div>
      </Container>
    </>
  );
}
