import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, FileText } from "lucide-react";
import { Container, Ltr, buttonVariants } from "@albayan/ui";
import { getMessages } from "@albayan/i18n";
import { ApiError } from "@albayan/api-client";
import { publicCatalogueBrand, publicCatalogueProduct } from "@albayan/api-client/fetch";
import { AddToQuote, type VariantView } from "@/components/quote/add-to-quote";
import { CatalogueImage } from "@/components/catalogue/image";
import { PageHeader } from "@/components/catalogue/page-header";
import { getSettings, tags } from "@/lib/api.server";
import { assertLocale, localePath } from "@/lib/locale";
import { buildMetadata, jsonLdScript } from "@/lib/seo";
import { loc, qs } from "@/lib/utils";
import { SITE_URL } from "@/lib/config";

import { slugParams } from "@/lib/static-params";

export const generateStaticParams = () => slugParams("products");

type Props = { params: Promise<{ locale: string; slug: string }> };

async function load(slug: string) {
  try {
    return await publicCatalogueProduct(slug, tags("products", `product:${slug}`));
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
  const name = loc(p, "name", locale);
  return buildMetadata({
    settings, locale, path: `/products/${slug}`,
    title: loc(p, "seoTitle", locale).text || `${name.text}${p.code ? ` (${p.code})` : ""}`,
    description: loc(p, "seoDescription", locale).text || loc(p, "shortDescription", locale).text || loc(p, "description", locale).text,
    image: p.image?.url, canonicalOverride: p.canonicalOverride,
  });
}

export default async function ProductPage({ params }: Props) {
  const { locale: raw, slug } = await params;
  const settings = await getSettings();
  const locale = assertLocale(raw, settings);
  const m = getMessages(locale);
  const p = await load(slug);
  const name = loc(p, "name", locale);
  const short = loc(p, "shortDescription", locale);
  const desc = loc(p, "description", locale);
  const brand = p.brand ? loc(p.brand, "name", locale) : null;
  const primaryCategory = p.categories[0];
  const brandDetail = p.brand ? await publicCatalogueBrand(p.brand.slug, tags("brands", `brand:${p.brand.slug}`)).catch(() => null) : null;

  const variants: VariantView[] = p.variants.map((v) => {
    const label = loc(v, "label", locale);
    const facts = [
      [m.product.packSize, v.packSize], [m.product.material, v.material], [m.product.capacity, v.capacity],
      [m.product.sterility, v.sterility], [m.product.closure, v.closure], [m.product.compatibility, v.compatibility],
    ].flatMap(([k, val]) => (val ? [{ k: k as string, v: val as string }] : []));
    return { id: v.id, label: label.text, lang: label.lang, facts, itemCode: v.itemCode, packSize: v.packSize };
  });

  const jsonLd = { "@context": "https://schema.org", "@type": "Product", name: name.text, sku: p.code ?? undefined, description: short.text || desc.text || undefined, brand: brand ? { "@type": "Brand", name: brand.text } : undefined, image: p.images.map((i) => i.url), url: `${SITE_URL}/${locale}/products/${slug}` };

  return (
    <>
      <PageHeader title={name.text} titleLang={name.lang} crumbLabel={m.common.breadcrumb}
        crumbs={[
          { label: m.common.home, href: localePath(locale) }, { label: m.lab.title, href: localePath(locale, "/lab-products") },
          ...(primaryCategory ? [{ label: loc(primaryCategory, "name", locale).text, href: localePath(locale, `/lab-products/${primaryCategory.slug}`) }] : []),
          { label: name.text },
        ]} />
      <Container className="grid gap-10 py-10 lg:grid-cols-2">
        <div className="space-y-3">
          <CatalogueImage image={p.images[0] ?? p.image} locale={locale} fallbackAlt={name.text} sizes="(min-width:1024px) 45vw, 95vw" priority className="rounded-lg border border-line" />
          {p.images.length > 1 ? (
            <ul className="grid grid-cols-4 gap-2">
              {p.images.slice(1, 5).map((img) => (
                <li key={img.url} className="relative aspect-square overflow-hidden rounded-md border border-line bg-mint">
                  <Image src={img.url} alt={(locale === "ar" ? img.altAr : null) ?? img.altEn ?? name.text} fill sizes="12vw" className="object-contain p-1" />
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <div className="space-y-6">
          <div className="space-y-2">
            {p.brand ? <Link href={localePath(locale, `/brands/${p.brand.slug}`)} className="text-sm font-bold uppercase tracking-wide text-teal hover:underline" lang={brand?.lang}>{brand?.text}</Link> : null}
            {p.code ? <p className="text-muted">{m.product.catalogueNumber}: <Ltr className="font-mono font-semibold text-navy">{p.code}</Ltr></p> : null}
            {short.text ? <p className="text-lg text-muted" lang={short.lang}>{short.text}</p> : null}
          </div>
          <AddToQuote productId={p.id} slug={p.slug} name={name.text} code={p.code} brand={brand?.text ?? null} variants={variants} quoteHref={localePath(locale, "/quote")} />
          <p className="rounded-md bg-mint p-3 text-sm text-navy">{m.product.matchingItemNote}</p>
          {brandDetail?.manufacturerCatalogueUrl ? (
            <a href={brandDetail.manufacturerCatalogueUrl} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline" })}>
              {m.product.manufacturerCatalogue} <ExternalLink className="size-4" aria-hidden />
            </a>
          ) : null}
        </div>
      </Container>

      <Container className="space-y-10 pb-10">
        {desc.text ? <section aria-labelledby="desc"><h2 id="desc" className="mb-3 text-2xl font-bold text-navy">{name.text}</h2><p className="max-w-3xl whitespace-pre-line text-lg text-ink/90" lang={desc.lang}>{desc.text}</p></section> : null}
        <section aria-labelledby="specs">
          <h2 id="specs" className="mb-3 text-2xl font-bold text-navy">{m.product.specifications}</h2>
          {p.specifications.length > 0 ? (
            <dl className="grid max-w-3xl divide-y divide-line rounded-lg border border-line sm:grid-cols-[minmax(10rem,14rem)_1fr]">
              {p.specifications.map((s) => (
                <div key={s.key} className="contents">
                  <dt className="bg-surface-alt px-4 py-3 font-semibold text-navy sm:border-b sm:border-line" lang={locale === "ar" && s.labelAr ? "ar" : "en"}>{(locale === "ar" && s.labelAr) || s.labelEn}</dt>
                  <dd className="px-4 py-3 sm:border-b sm:border-line"><Ltr>{s.value}</Ltr>{s.unit ? <> <Ltr>{s.unit}</Ltr></> : null}</dd>
                </div>
              ))}
            </dl>
          ) : <p className="text-muted">{m.product.noSpecifications}</p>}
        </section>
        {p.documents.length > 0 ? (
          <section aria-labelledby="docs">
            <h2 id="docs" className="mb-3 text-2xl font-bold text-navy">{m.product.documents}</h2>
            <ul className="space-y-2">
              {p.documents.map((d) => (
                <li key={d.id}><a href={d.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 font-semibold text-teal underline"><FileText className="size-4" aria-hidden />{loc(d, "title", locale).text}</a></li>
              ))}
            </ul>
          </section>
        ) : null}
        <p><Link href={localePath(locale, `/quote${qs({ type: "LAB_PRODUCTS" })}`)} className="font-semibold text-teal underline">{m.product.askAboutItem}</Link></p>
      </Container>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(jsonLd)} />
    </>
  );
}
