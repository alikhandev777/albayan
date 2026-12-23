import Link from "next/link";
import { ArrowRight, Armchair, ArrowUpRight, Eye, FlaskConical, Target } from "lucide-react";
import { buttonVariants, Container, cn } from "@albayan/ui";
import { getMessages } from "@albayan/i18n";
import { publicCatalogueProducts, publicCatalogueProjects } from "@albayan/api-client/fetch";
import { CatalogueImage } from "@/components/catalogue/image";
import { ProductCard } from "@/components/catalogue/product-card";
import { BrandRibbon } from "@/components/marketing/brand-ribbon";
import { CtaBand } from "@/components/marketing/cta-band";
import { HeroSheet } from "@/components/marketing/hero-sheet";
import { ProcessSteps } from "@/components/marketing/process-steps";
import { SectionHeading } from "@/components/marketing/section-heading";
import { SectorGrid, sectorList } from "@/components/marketing/sector-grid";
import { StatBand } from "@/components/marketing/stat-band";
import { glyphFor } from "@/components/site/graphics";
import { SearchBox } from "@/components/site/search-box";
import { getBrands, getCategories, getContent, getFurniture, getSettings, tags } from "@/lib/api.server";
import { list, obj, text } from "@/lib/content";
import { assertLocale, localePath } from "@/lib/locale";
import { buildMetadata } from "@/lib/seo";
import { loc, productCountLabel } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const settings = await getSettings();
  const locale = assertLocale((await params).locale, settings);
  const blocks = await getContent(["home.hero"]);
  const m = getMessages(locale);
  return buildMetadata({ settings, locale, path: "/", title: `${m.meta.siteName} | ${m.meta.tagline}`, description: text(blocks, "home.hero", "intro", locale).text });
}

/** Featured products first; when none are flagged yet, the newest published products keep the rail alive. */
async function railProducts() {
  const featured = await publicCatalogueProducts({ featured: "true", pageSize: 8 } as never, tags("products")).catch(() => null);
  if (featured && featured.items.length > 0) return featured.items;
  const latest = await publicCatalogueProducts({ pageSize: 8 } as never, tags("products")).catch(() => null);
  return latest?.items ?? [];
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const settings = await getSettings();
  const locale = assertLocale((await params).locale, settings);
  const m = getMessages(locale);
  const k = m.marketing;
  const [blocks, categories, brands, ranges, projects, rail] = await Promise.all([
    getContent(["home.hero", "home.sections", "about.company"]),
    getCategories(true),
    getBrands(),
    getFurniture().catch(() => []),
    publicCatalogueProjects({ pageSize: 3 } as never, tags("projects")).catch(() => ({ items: [] as never[] })),
    railProducts(),
  ]);
  const hero = (f: string, fb: string) => text(blocks, "home.hero", f, locale, fb);
  const sec = (key: string) => obj(blocks, "home.sections", key, locale) ?? {};
  const topCategories = categories.filter((c) => !c.parentSlug);
  const abdos = brands.find((b) => b.slug === "abdos");
  const about = list<string>(blocks, "about.company", "paragraphs", locale);
  const aboutText = (f: string) => text(blocks, "about.company", f, locale);
  const headline = hero("headline", m.meta.tagline);
  const intro = hero("intro", "");

  // Bento: the two categories with the most products lead; ties keep the editor's sort order.
  const bento = [...topCategories].sort((a, b) => b.productCount - a.productCount);
  const lead = bento.slice(0, 2);
  const restCats = bento.slice(2);

  return (
    <>
      {/* ── Hero ─────────────────────────────────────────────── */}
      <section className="blueprint relative overflow-hidden bg-gradient-to-b from-mint via-mint-soft to-white">
        <Container className="relative grid items-center gap-14 pb-20 pt-12 lg:grid-cols-[1fr_1.05fr] lg:gap-12 lg:pb-24 lg:pt-16">
          <div className="space-y-7">
            <p className="eyebrow rise">{m.home.eyebrow}</p>
            <h1 className="rise text-[2.6rem] font-bold leading-[1.04] tracking-tight text-navy sm:text-6xl" style={{ ["--d" as string]: "0.06s" }} lang={headline.lang}>{headline.text}</h1>
            {intro.text ? <p className="rise max-w-xl text-lg leading-relaxed text-muted" style={{ ["--d" as string]: "0.14s" }} lang={intro.lang}>{intro.text}</p> : null}
            <div className="rise flex flex-col gap-3 sm:flex-row" style={{ ["--d" as string]: "0.22s" }}>
              <Link href={localePath(locale, "/lab-products")} className={cn(buttonVariants({ variant: "navy", size: "lg" }), "shadow-card")}>
                <FlaskConical className="size-5" aria-hidden /> {hero("primaryCta", m.nav.labProducts).text}
              </Link>
              <Link href={localePath(locale, "/furniture")} className={cn(buttonVariants({ variant: "outline", size: "lg" }), "bg-white/80")}>
                <Armchair className="size-5" aria-hidden /> {hero("secondaryCta", m.nav.furniture).text}
              </Link>
            </div>
            <div className="rise max-w-xl space-y-3 rounded-lg border border-line bg-white/90 p-3 shadow-card backdrop-blur" style={{ ["--d" as string]: "0.3s" }}>
              <SearchBox locale={locale} placeholder={k.heroSearchHint} label={m.header.searchLabel} submitLabel={m.common.search} />
              {topCategories.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2 px-1 text-sm">
                  <span className="font-semibold text-muted">{k.heroPopular}:</span>
                  {topCategories.slice(0, 4).map((c) => (
                    <Link key={c.id} href={localePath(locale, `/lab-products/${c.slug}`)} className="rounded-full bg-mint px-3 py-1 font-medium text-navy hover:bg-mint-deep" lang={loc(c, "name", locale).lang}>{loc(c, "name", locale).text}</Link>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
          <HeroSheet m={m} />
        </Container>
      </section>

      {/* ── Brand ribbon ─────────────────────────────────────── */}
      {brands.length > 0 ? (
        <section aria-labelledby="ribbon" className="border-y border-line bg-white py-6">
          <Container className="flex flex-col gap-4 lg:flex-row lg:items-center lg:gap-8">
            <div className="flex shrink-0 items-center justify-between gap-4 lg:w-44 lg:flex-col lg:items-start">
              <h2 id="ribbon" className="text-xs font-bold uppercase tracking-[0.16em] text-muted">{k.brandsRibbon}</h2>
              <Link href={localePath(locale, "/brands")} className="text-sm font-bold text-teal"><span className="grow-line">{k.brandsRibbonCta}</span></Link>
            </div>
            <div className="min-w-0 flex-1"><BrandRibbon brands={brands} locale={locale} label={k.brandsRibbon} /></div>
          </Container>
        </section>
      ) : null}

      {/* ── 01 Two business lines ────────────────────────────── */}
      <Container as="section" className="py-16 lg:py-24">
        <SectionHeading index="01" eyebrow={k.linesEyebrow} title={k.linesTitle} body={k.linesBody} />
        <div className="grid gap-6 lg:grid-cols-2">
          {[
            {
              href: "/lab-products", tag: k.labLineTag, Icon: FlaskConical, title: sec("labProducts").title ?? m.home.labTitle, body: sec("labProducts").body,
              cta: k.labLineCta, includes: k.labLineIncludes, items: topCategories.slice(0, 6).map((c) => ({ key: c.id, href: `/lab-products/${c.slug}`, label: loc(c, "name", locale) })),
            },
            {
              href: "/furniture", tag: k.furnitureLineTag, Icon: Armchair, title: sec("furniture").title ?? m.nav.furniture, body: sec("furniture").body,
              cta: k.furnitureLineCta, includes: k.furnitureLineIncludes, items: ranges.slice(0, 6).map((r) => ({ key: r.id, href: `/furniture/${r.slug}`, label: loc(r, "name", locale) })),
            },
          ].map((line, i) => (
            <article key={line.href} className={cn("reveal group relative flex flex-col overflow-hidden rounded-xl border p-8 sm:p-10", i === 0 ? "border-navy bg-navy text-white" : "border-line bg-mint-soft text-navy")}>
              <div aria-hidden className={cn("absolute inset-0", i === 0 ? "blueprint-dark" : "blueprint")} />
              <line.Icon aria-hidden strokeWidth={0.8} className={cn("absolute -end-6 -top-6 size-48 transition-transform duration-500 group-hover:rotate-6", i === 0 ? "text-white/[0.06]" : "text-teal/10")} />
              <div className="relative flex flex-1 flex-col gap-5">
                <span className={cn("inline-flex w-fit items-center gap-2 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider", i === 0 ? "bg-white/10 text-mint" : "bg-white text-teal-dark")}>
                  <line.Icon className="size-3.5" aria-hidden />{line.tag}
                </span>
                <h3 className="text-3xl font-bold leading-tight">{line.title}</h3>
                {line.body ? <p className={cn("max-w-md text-lg", i === 0 ? "text-white/80" : "text-muted")}>{line.body}</p> : null}
                {line.items.length > 0 ? (
                  <div className="mt-2">
                    <p className={cn("mb-3 text-xs font-bold uppercase tracking-[0.14em]", i === 0 ? "text-teal-line" : "text-teal")}>{line.includes}</p>
                    <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
                      {line.items.map((it) => (
                        <li key={it.key}>
                          <Link href={localePath(locale, it.href)} className={cn("group/l inline-flex items-center gap-2 text-[0.95rem] font-medium", i === 0 ? "text-white/90 hover:text-white" : "text-navy hover:text-teal-dark")} lang={it.label.lang}>
                            <span aria-hidden className={cn("size-1.5 rotate-45", i === 0 ? "bg-teal-line" : "bg-teal")} />
                            <span className="grow-line">{it.label.text}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                <div className="mt-auto pt-6">
                  <Link href={localePath(locale, line.href)} className={cn(buttonVariants({ size: "lg" }), i === 0 ? "bg-white text-navy hover:bg-mint" : "")}>
                    {line.cta}<ArrowRight className="size-5 rtl:rotate-180" aria-hidden />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </Container>

      {/* ── Figures ──────────────────────────────────────────── */}
      <StatBand stats={[
        { value: "2020", label: k.statsSince },
        { value: brands.length, label: k.statsBrands },
        { value: topCategories.length, label: k.statsCategories },
        { value: ranges.length, label: k.statsRanges },
        { value: sectorList(m).length, label: k.statsSectors },
      ]} />

      {/* ── 02 Categories bento ──────────────────────────────── */}
      {topCategories.length > 0 ? (
        <Container as="section" className="py-16 lg:py-24">
          <SectionHeading index="02" eyebrow={k.categoriesEyebrow} title={m.home.categoriesTitle} body={k.categoriesBody} action={{ href: localePath(locale, "/lab-products"), label: m.common.viewAll }} />
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {lead.map((c) => {
              const name = loc(c, "name", locale);
              const desc = loc(c, "description", locale);
              const Icon = glyphFor(c.slug);
              return (
                <li key={c.id} className="lift reveal group relative flex min-h-72 flex-col justify-between overflow-hidden rounded-xl border border-line bg-white p-7 shadow-card sm:col-span-1 lg:col-span-2">
                  <div aria-hidden className="blueprint absolute inset-y-0 end-0 w-1/2 bg-mint-soft [mask-image:linear-gradient(to_left,#000,transparent)] rtl:[mask-image:linear-gradient(to_right,#000,transparent)]" />
                  <Icon aria-hidden strokeWidth={0.9} className="absolute -bottom-6 end-4 size-40 text-teal/15 transition-transform duration-500 group-hover:-translate-y-2" />
                  <div className="relative flex items-start justify-between gap-4">
                    <span className="grid size-14 place-items-center rounded-lg bg-navy text-white transition-colors group-hover:bg-teal"><Icon className="size-7" strokeWidth={1.6} aria-hidden /></span>
                    {c.productCount > 0 ? <span className="rounded-full bg-mint px-3 py-1 text-xs font-bold text-teal-dark">{productCountLabel(m, c.productCount)}</span> : null}
                  </div>
                  <div className="relative max-w-sm space-y-2">
                    <h3 className="text-2xl font-bold leading-snug text-navy"><Link href={localePath(locale, `/lab-products/${c.slug}`)} className="after:absolute after:inset-0" lang={name.lang}>{name.text}</Link></h3>
                    {desc.text ? <p className="line-clamp-2 text-muted" lang={desc.lang}>{desc.text}</p> : null}
                    <span className="inline-flex items-center gap-1.5 pt-1 text-sm font-bold text-teal">{k.categoryExplore}<ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 rtl:-scale-x-100" aria-hidden /></span>
                  </div>
                </li>
              );
            })}
            {restCats.map((c) => {
              const name = loc(c, "name", locale);
              const desc = loc(c, "description", locale);
              const Icon = glyphFor(c.slug);
              return (
                <li key={c.id} className="lift reveal group relative flex flex-col gap-4 rounded-xl border border-line bg-white p-6 shadow-card">
                  <div className="flex items-center justify-between">
                    <span className="grid size-11 place-items-center rounded-md bg-mint text-teal transition-colors group-hover:bg-teal group-hover:text-white"><Icon className="size-5" strokeWidth={1.7} aria-hidden /></span>
                    <ArrowUpRight className="size-5 text-line transition-colors group-hover:text-teal rtl:-scale-x-100" aria-hidden />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-semibold leading-snug text-navy"><Link href={localePath(locale, `/lab-products/${c.slug}`)} className="after:absolute after:inset-0" lang={name.lang}>{name.text}</Link></h3>
                    {desc.text ? <p className="line-clamp-2 text-sm text-muted" lang={desc.lang}>{desc.text}</p> : null}
                  </div>
                  {c.productCount > 0 ? <p className="mt-auto text-xs font-bold text-teal-dark">{productCountLabel(m, c.productCount)}</p> : null}
                </li>
              );
            })}
            {restCats.length % 4 !== 0 ? (
              <li className={cn("relative flex flex-col justify-between gap-5 overflow-hidden rounded-xl bg-navy p-6 text-white", ["", "lg:col-span-3", "lg:col-span-2", ""][restCats.length % 4])}>
                <div aria-hidden className="blueprint-dark absolute inset-0" />
                <div className="relative space-y-2">
                  <p className="text-lg font-bold leading-snug">{m.search.sendItemCode}</p>
                  <p className="text-sm text-white/75">{m.lab.noProductsHelp}</p>
                </div>
                <Link href={localePath(locale, "/quote?type=LAB_PRODUCTS")} className="relative inline-flex items-center gap-1.5 text-sm font-bold text-mint hover:text-white">
                  <span className="grow-line">{m.nav.requestQuote}</span><ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
                </Link>
              </li>
            ) : null}
          </ul>
        </Container>
      ) : null}

      {/* ── 03 Product rail ──────────────────────────────────── */}
      {rail.length > 0 ? (
        <section className="border-y border-line bg-surface-alt py-16 lg:py-24">
          <Container>
            <SectionHeading index="03" eyebrow={k.featuredEyebrow} title={k.featuredTitle} body={k.featuredBody} action={{ href: localePath(locale, "/products"), label: m.lab.allProducts }} />
            <ul className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-4 [&>li]:w-[78%] [&>li]:shrink-0 [&>li]:snap-start sm:[&>li]:w-[45%] lg:[&>li]:w-[calc((100%-3.75rem)/4)]">
              {rail.map((p, i) => <ProductCard key={p.id} p={p} locale={locale} m={m} priority={i < 2} />)}
            </ul>
          </Container>
        </section>
      ) : null}

      {/* ── Featured range (only once the brand is published) ── */}
      {abdos && sec("featuredRange").title ? (
        <Container as="section" className="pt-16 lg:pt-24">
          <div className="sheet grid gap-8 overflow-hidden rounded-sm p-8 sm:p-12 lg:grid-cols-[1fr_auto] lg:items-center">
            <div className="max-w-2xl space-y-3">
              <p className="eyebrow">{k.rangeEyebrow}</p>
              <h2 className="text-3xl font-bold text-navy">{sec("featuredRange").title}</h2>
              {sec("featuredRange").body ? <p className="text-lg text-muted">{sec("featuredRange").body}</p> : null}
            </div>
            <Link href={localePath(locale, "/brands/abdos")} className={buttonVariants({ variant: "navy", size: "lg" })}>{sec("featuredRange").cta ?? m.home.viewBrand}<ArrowRight className="size-5 rtl:rotate-180" aria-hidden /></Link>
          </div>
        </Container>
      ) : null}

      {/* ── 04 Sectors ───────────────────────────────────────── */}
      <Container as="section" className="py-16 lg:py-24">
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <SectionHeading index="04" eyebrow={k.sectorsEyebrow} title={k.sectorsTitle} body={k.sectorsBody} className="lg:mb-0 lg:flex-col lg:items-start" />
          <SectorGrid m={m} />
        </div>
      </Container>

      {/* ── 05 Process ───────────────────────────────────────── */}
      <section className="blueprint relative border-y border-line bg-mint-soft py-16 lg:py-24">
        <Container>
          <SectionHeading index="05" eyebrow={k.processEyebrow} title={k.processTitle} body={k.processBody} action={{ href: localePath(locale, "/quote"), label: k.processCta }} />
          <ProcessSteps m={m} />
        </Container>
      </section>

      {/* ── 06 Projects ──────────────────────────────────────── */}
      {projects.items.length > 0 ? (
        <Container as="section" className="py-16 lg:py-24">
          <SectionHeading index="06" eyebrow={m.projects.title} title={sec("projects").title ?? m.projects.title} body={sec("projects").body} action={{ href: localePath(locale, "/projects"), label: sec("projects").cta ?? m.common.viewAll }} />
          <ul className="grid gap-6 sm:grid-cols-3">
            {projects.items.map((p) => {
              const t = loc(p, "title", locale);
              return (
                <li key={p.id} className="lift reveal group relative overflow-hidden rounded-xl border border-line bg-white shadow-card">
                  <CatalogueImage image={p.image} kind="HOME" locale={locale} fallbackAlt={t.text} sizes="(min-width:640px) 30vw, 90vw" />
                  <div className="space-y-1 p-5">
                    <h3 className="text-lg font-semibold text-navy"><Link href={localePath(locale, `/projects/${p.slug}`)} className="after:absolute after:inset-0" lang={t.lang}>{t.text}</Link></h3>
                    {p.city ? <p className="text-sm text-muted">{p.city}</p> : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </Container>
      ) : null}

      {/* ── About ────────────────────────────────────────────── */}
      {about.length > 0 ? (
        <Container as="section" className={cn(projects.items.length > 0 ? "pb-4" : "pt-16 lg:pt-24")}>
          <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
            <div className="space-y-5">
              <p className="eyebrow">{k.aboutEyebrow}</p>
              <h2 className="text-3xl font-bold tracking-tight text-navy sm:text-[2.5rem]">{aboutText("title").text || m.nav.about}</h2>
              <div className="space-y-4 text-lg leading-relaxed text-ink/85">{about.map((p, i) => <p key={i}>{p}</p>)}</div>
              <Link href={localePath(locale, "/about")} className="inline-flex items-center gap-1.5 font-bold text-teal"><span className="grow-line">{k.aboutCta}</span><ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></Link>
            </div>
            <div className="grid content-start gap-4">
              {[
                { Icon: Eye, title: aboutText("visionTitle"), body: aboutText("vision") },
                { Icon: Target, title: aboutText("missionTitle"), body: aboutText("mission") },
              ].filter((x) => x.body.text).map(({ Icon, title, body }) => (
                <div key={title.text} className="sheet rounded-sm p-7">
                  <div className="mb-3 flex items-center gap-3">
                    <span className="grid size-10 place-items-center rounded-md bg-mint text-teal"><Icon className="size-5" aria-hidden /></span>
                    <h3 className="text-lg font-bold text-navy" lang={title.lang}>{title.text}</h3>
                  </div>
                  <p className="leading-relaxed text-muted" lang={body.lang}>{body.text}</p>
                </div>
              ))}
            </div>
          </div>
        </Container>
      ) : null}

      {/* ── Closing CTA ──────────────────────────────────────── */}
      <CtaBand locale={locale} m={m} settings={settings} title={sec("sendList").title} body={sec("sendList").body} uploadLabel={sec("sendList").cta} />
    </>
  );
}
