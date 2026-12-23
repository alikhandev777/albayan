import { Container } from "@albayan/ui";
import { fmt, getMessages } from "@albayan/i18n";
import { publicCatalogueFacets, publicCatalogueProducts } from "@albayan/api-client/fetch";
import { FilterPanel } from "@/components/catalogue/filter-panel";
import { NoResults } from "@/components/catalogue/no-results";
import { PageHeader } from "@/components/catalogue/page-header";
import { Pager } from "@/components/catalogue/pager";
import { ProductGrid } from "@/components/catalogue/product-grid";
import { getSettings, tags } from "@/lib/api.server";
import { assertLocale, localePath } from "@/lib/locale";
import { buildMetadata } from "@/lib/seo";
import { intParam, one, qs } from "@/lib/utils";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params, searchParams }: Props) {
  const settings = await getSettings();
  const locale = assertLocale((await params).locale, settings);
  const m = getMessages(locale);
  const q = one((await searchParams).q);
  // Search result pages are thin/duplicate content: indexed only as the unfiltered catalogue index.
  return buildMetadata({ settings, locale, path: "/products", title: q ? fmt(m.search.resultsFor, { q }) : m.lab.allProducts, noindex: !!q });
}

/** Browse + search. Filters and the query live in the URL, so every state is shareable and server-rendered. */
export default async function ProductsPage({ params, searchParams }: Props) {
  const settings = await getSettings();
  const locale = assertLocale((await params).locale, settings);
  const sp = await searchParams;
  const m = getMessages(locale);
  const page = intParam(sp.page);
  const current = { q: one(sp.q), brand: one(sp.brand), category: one(sp.category), sterility: one(sp.sterility), material: one(sp.material) };
  const [result, facets] = await Promise.all([
    publicCatalogueProducts({ ...current, page, pageSize: 24 } as never, current.q ? ({ cache: "no-store" } as RequestInit) : tags("products")),
    publicCatalogueFacets(current as never, current.q ? ({ cache: "no-store" } as RequestInit) : tags("products")),
  ]);
  const base = localePath(locale, "/products");
  return (
    <>
      <PageHeader crumbLabel={m.common.breadcrumb} title={current.q ? fmt(m.search.resultsFor, { q: current.q }) : m.lab.allProducts}
        crumbs={[{ label: m.common.home, href: localePath(locale) }, { label: m.lab.title, href: localePath(locale, "/lab-products") }, { label: m.search.title }]} />
      <Container className="grid gap-8 py-10 lg:grid-cols-[16rem_1fr]">
        <FilterPanel facets={facets} current={current} basePath={base} locale={locale} m={m} />
        <div className="flex min-h-[70vh] flex-col space-y-6">
          <p className="text-sm text-muted" aria-live="polite">{fmt(m.filters.showing, { count: result.total })}</p>
          {result.items.length === 0 ? <NoResults q={current.q} locale={locale} m={m} /> : <ProductGrid items={result.items} locale={locale} m={m} />}
          <Pager page={result.page} totalPages={result.totalPages} m={m} hrefFor={(p) => `${base}${qs({ ...current, page: p > 1 ? p : undefined })}`} />
        </div>
      </Container>
    </>
  );
}
