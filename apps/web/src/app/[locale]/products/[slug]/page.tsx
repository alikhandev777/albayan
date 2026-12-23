import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, FileText, MessageCircle, ShieldCheck } from "lucide-react";
import { Container, Ltr, buttonVariants, cn } from "@albayan/ui";
import { fmt, getMessages } from "@albayan/i18n";
import { ApiError } from "@albayan/api-client";
import { publicCatalogueBrand, publicCatalogueProduct, publicCatalogueProducts } from "@albayan/api-client/fetch";
import { whatsappLink } from "@albayan/validation";
import { AddToQuote, type VariantView } from "@/components/quote/add-to-quote";
import { CatalogueImage } from "@/components/catalogue/image";
import { ProductGrid } from "@/components/catalogue/product-grid";
import { CtaBand } from "@/components/marketing/cta-band";
import { SectionHeading } from "@/components/marketing/section-heading";
import { getSettings, tags } from "@/lib/api.server";
import { assertLocale, localePath } from "@/lib/locale";
import { buildMetadata, jsonLdScript } from "@/lib/seo";
import { loc } from "@/lib/utils";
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
  const [brandDetail, related] = await Promise.all([
    p.brand ? publicCatalogueBrand(p.brand.slug, tags("brands", `brand:${p.brand.slug}`)).catch(() => null) : null,
    primaryCategory
      ? publicCatalogueProducts({ category: primaryCategory.slug, pageSize: 5 } as never, tags("products", `category:${primaryCategory.slug}`)).then((r) => r.items.filter((x) => x.id !== p.id).slice(0, 4)).catch(() => [])
      : [],
  ]);
  const k = m.marketing;
  const waText = fmt(k.productWhatsappText, { name: name.text, code: p.code ? ` (${p.code})` : "" });
  const categoryName = primaryCategory ? loc(primaryCategory, "name", locale) : null;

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
      <Container className="grid items-start gap-8 py-8 lg:grid-cols-2 lg:gap-12 lg:py-10">
        <div className="space-y-6">
          <div className="overflow-hidden rounded-xl border border-line">
            <CatalogueImage image={p.images[0] ?? p.image} slug={primaryCategory?.slug ?? p.brand?.slug} locale={locale} fallbackAlt={name.text} sizes="(min-width:1024px) 45vw, 95vw" priority className="lg:aspect-auto lg:h-[clamp(16rem,calc(100dvh-17rem),32rem)]" />
          </div>
          {p.images.length > 1 ? (
            <ul className="grid grid-cols-4 gap-2">
              {p.images.slice(1, 5).map((img) => (
                <li key={img.url} className="relative aspect-square overflow-hidden rounded-md border border-line bg-mint">
                  <Image src={img.url} alt={(locale === "ar" ? img.altAr : null) ?? img.altEn ?? name.text} fill sizes="12vw" className="object-contain p-1" />
                </li>
              ))}
            </ul>
          ) : null}
          <div className="rounded-xl border border-line bg-white p-5 sm:p-6">
            <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-navy"><ShieldCheck className="size-5 text-teal" aria-hidden />{k.productAssureTitle}</h2>
            <ol className="space-y-3">
              {[k.productAssure1, k.productAssure2, k.productAssure3].map((t, i) => (
                <li key={t} className="flex gap-3 text-[0.95rem] text-navy">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-navy font-mono text-[0.7rem] font-bold text-white" dir="ltr">{i + 1}</span>
                  <span>{t}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <div className="space-y-6">
          <div className="space-y-3">
            {categoryName ? <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted" lang={categoryName.lang}>{categoryName.text}</p> : null}
            <h1 className="text-3xl font-bold leading-tight tracking-tight text-navy sm:text-4xl" lang={name.lang}>{name.text}</h1>
            {p.brand ? <Link href={localePath(locale, `/brands/${p.brand.slug}`)} className="block w-fit text-xs font-bold uppercase tracking-[0.14em] text-teal hover:underline" lang={brand?.lang}>{brand?.text}</Link> : null}
            {p.code ? (
              <p className="inline-flex items-center gap-2 rounded-sm border border-line bg-white px-3 py-1.5 text-sm text-muted">
                {m.product.catalogueNumber}: <Ltr className="font-mono font-semibold text-navy">{p.code}</Ltr>
              </p>
            ) : null}
            {short.text ? <p className="text-lg leading-relaxed text-ink/85" lang={short.lang}>{short.text}</p> : null}
          </div>
          <div className="rounded-xl border border-line bg-white p-5 shadow-card sm:p-6">
            <AddToQuote productId={p.id} slug={p.slug} name={name.text} code={p.code} brand={brand?.text ?? null} variants={variants} quoteHref={localePath(locale, "/quote")} />
          </div>
          <div className={cn("grid gap-3", brandDetail?.manufacturerCatalogueUrl && "sm:grid-cols-2")}>
            <a href={whatsappLink(settings.contact.whatsapp, waText)} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: "outline" }), "w-full")}>
              <MessageCircle className="size-4 text-teal" aria-hidden /> {k.productAskWhatsapp}
            </a>
            {brandDetail?.manufacturerCatalogueUrl ? (
              <a href={brandDetail.manufacturerCatalogueUrl} target="_blank" rel="noopener noreferrer" className={cn(buttonVariants({ variant: "outline" }), "w-full")}>
                {m.product.manufacturerCatalogue} <ExternalLink className="size-4" aria-hidden />
              </a>
            ) : null}
          </div>
          <p className="border-s-2 border-teal ps-3 text-sm text-muted">{m.product.matchingItemNote}</p>
          {desc.text ? (
            <section aria-labelledby="desc">
              <h2 id="desc" className="mb-3 text-xl font-bold text-navy">{name.text}</h2>
              <p className="whitespace-pre-line leading-relaxed text-ink/85" lang={desc.lang}>{desc.text}</p>
            </section>
          ) : null}
          <section aria-labelledby="specs">
            <h2 id="specs" className="mb-3 text-xl font-bold text-navy">{m.product.specifications}</h2>
            {p.specifications.length > 0 ? (
              <dl className="grid overflow-hidden rounded-xl border border-line bg-white sm:grid-cols-[minmax(9rem,12rem)_1fr]">
                {p.specifications.map((s) => (
                  <div key={s.key} className="contents">
                    <dt className="border-b border-line bg-white px-5 py-3 text-sm font-semibold text-navy" lang={locale === "ar" && s.labelAr ? "ar" : "en"}>{(locale === "ar" && s.labelAr) || s.labelEn}</dt>
                    <dd className="border-b border-line px-5 py-3"><Ltr>{s.value}</Ltr>{s.unit ? <> <Ltr>{s.unit}</Ltr></> : null}</dd>
                  </div>
                ))}
              </dl>
            ) : <p className="rounded-xl border border-line bg-white p-5 text-muted">{m.product.noSpecifications}</p>}
          </section>
          {p.documents.length > 0 ? (
            <section aria-labelledby="docs">
              <h2 id="docs" className="mb-3 text-xl font-bold text-navy">{m.product.documents}</h2>
              <ul className="space-y-2">
                {p.documents.map((d) => (
                  <li key={d.id}>
                    <a href={d.url} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-3 rounded-lg border border-line bg-white p-4 font-semibold text-navy hover:border-teal">
                      <span className="grid size-10 place-items-center rounded-md bg-navy text-white"><FileText className="size-5" aria-hidden /></span>
                      <span className="flex-1">{loc(d, "title", locale).text}</span>
                      <ExternalLink className="size-4 text-muted group-hover:text-teal" aria-hidden />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </Container>

      {related.length > 0 ? (
        <Container as="section" className="border-t border-line py-10 lg:py-12">
          <SectionHeading eyebrow={k.featuredEyebrow} title={fmt(k.productRelated, { category: categoryName?.text ?? m.lab.title })}
            action={primaryCategory ? { href: localePath(locale, `/lab-products/${primaryCategory.slug}`), label: m.common.viewAll } : undefined} />
          <ProductGrid items={related} locale={locale} m={m} />
        </Container>
      ) : null}
      <CtaBand locale={locale} m={m} settings={settings} />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdScript(jsonLd)} />
    </>
  );
}
