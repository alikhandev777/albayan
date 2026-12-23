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
import { PageHeader } from "@/components/catalogue/page-header";
import { ProductGrid } from "@/components/catalogue/product-grid";
import { CtaBand } from "@/components/marketing/cta-band";
import { SectionHeading } from "@/components/marketing/section-heading";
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
      <PageHeader title={name.text} titleLang={name.lang} crumbLabel={m.common.breadcrumb} eyebrow={categoryName?.text ?? m.lab.title}
        crumbs={[
          { label: m.common.home, href: localePath(locale) }, { label: m.lab.title, href: localePath(locale, "/lab-products") },
          ...(primaryCategory ? [{ label: loc(primaryCategory, "name", locale).text, href: localePath(locale, `/lab-products/${primaryCategory.slug}`) }] : []),
          { label: name.text },
        ]} />
      <Container className="grid gap-10 py-10 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:py-14">
        <div className="space-y-3 lg:sticky lg:top-40 lg:self-start">
          <div className="sheet overflow-hidden rounded-sm p-2">
            <CatalogueImage image={p.images[0] ?? p.image} slug={primaryCategory?.slug ?? p.brand?.slug} locale={locale} fallbackAlt={name.text} sizes="(min-width:1024px) 45vw, 95vw" priority />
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
        </div>
        <div className="space-y-7">
          <div className="space-y-3">
            {p.brand ? <Link href={localePath(locale, `/brands/${p.brand.slug}`)} className="block w-fit text-xs font-bold uppercase tracking-[0.14em] text-teal hover:underline" lang={brand?.lang}>{brand?.text}</Link> : null}
            {p.code ? (
              <p className="inline-flex items-center gap-2 rounded-sm border border-line bg-surface-alt px-3 py-1.5 text-sm text-muted">
                {m.product.catalogueNumber}: <Ltr className="font-mono font-semibold text-navy">{p.code}</Ltr>
              </p>
            ) : null}
            {short.text ? <p className="text-lg leading-relaxed text-ink/85" lang={short.lang}>{short.text}</p> : null}
          </div>
          <div className="rounded-xl border border-line bg-white p-5 shadow-card sm:p-6">
            <AddToQuote productId={p.id} slug={p.slug} name={name.text} code={p.code} brand={brand?.text ?? null} variants={variants} quoteHref={localePath(locale, "/quote")} />
          </div>
          <div className="blueprint rounded-xl border border-line bg-mint-soft p-5 sm:p-6">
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
          <div className="flex flex-wrap gap-3">
            <a href={whatsappLink(settings.contact.whatsapp, waText)} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline" })}>
              <MessageCircle className="size-4 text-teal" aria-hidden /> {k.productAskWhatsapp}
            </a>
            {brandDetail?.manufacturerCatalogueUrl ? (
              <a href={brandDetail.manufacturerCatalogueUrl} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "ghost" })}>
                {m.product.manufacturerCatalogue} <ExternalLink className="size-4" aria-hidden />
              </a>
            ) : null}
          </div>
          <p className="border-s-2 border-teal ps-3 text-sm text-muted">{m.product.matchingItemNote}</p>
        </div>
      </Container>

      <section className="border-t border-line bg-surface-alt py-14">
        <Container className="grid gap-12 lg:grid-cols-[1.2fr_1fr]">
          <div className="space-y-10">
            {desc.text ? (
              <section aria-labelledby="desc">
                <h2 id="desc" className="mb-4 text-2xl font-bold text-navy">{name.text}</h2>
                <p className="max-w-3xl whitespace-pre-line text-lg leading-relaxed text-ink/85" lang={desc.lang}>{desc.text}</p>
              </section>
            ) : null}
            <section aria-labelledby="specs">
              <h2 id="specs" className="mb-4 text-2xl font-bold text-navy">{m.product.specifications}</h2>
              {p.specifications.length > 0 ? (
                <dl className="grid overflow-hidden rounded-xl border border-line bg-white sm:grid-cols-[minmax(10rem,14rem)_1fr]">
                  {p.specifications.map((s) => (
                    <div key={s.key} className="contents">
                      <dt className="border-b border-line bg-mint-soft px-5 py-3 text-sm font-semibold text-navy" lang={locale === "ar" && s.labelAr ? "ar" : "en"}>{(locale === "ar" && s.labelAr) || s.labelEn}</dt>
                      <dd className="border-b border-line px-5 py-3"><Ltr>{s.value}</Ltr>{s.unit ? <> <Ltr>{s.unit}</Ltr></> : null}</dd>
                    </div>
                  ))}
                </dl>
              ) : <p className="rounded-xl border border-dashed border-line bg-white p-5 text-muted">{m.product.noSpecifications}</p>}
            </section>
          </div>
          <div className="space-y-6">
            {p.documents.length > 0 ? (
              <section aria-labelledby="docs">
                <h2 id="docs" className="mb-4 text-2xl font-bold text-navy">{m.product.documents}</h2>
                <ul className="space-y-2">
                  {p.documents.map((d) => (
                    <li key={d.id}>
                      <a href={d.url} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-3 rounded-lg border border-line bg-white p-4 font-semibold text-navy hover:border-teal">
                        <span className="grid size-10 place-items-center rounded-md bg-mint text-teal"><FileText className="size-5" aria-hidden /></span>
                        <span className="flex-1">{loc(d, "title", locale).text}</span>
                        <ExternalLink className="size-4 text-muted group-hover:text-teal" aria-hidden />
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            <div className="rounded-xl bg-navy p-6 text-white">
              <p className="text-lg font-bold">{m.product.askAboutItem}</p>
              <p className="mt-1 text-sm text-white/75">{m.lab.noProductsHelp}</p>
              <Link href={localePath(locale, `/quote${qs({ type: "LAB_PRODUCTS" })}`)} className={cn(buttonVariants(), "mt-4 bg-white text-navy hover:bg-mint")}>{m.nav.requestQuote}</Link>
            </div>
          </div>
        </Container>
      </section>

      {related.length > 0 ? (
        <Container as="section" className="pt-14 lg:pt-20">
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
