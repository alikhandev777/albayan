import Link from "next/link";
import { ArrowRight, Armchair, FileUp, FlaskConical } from "lucide-react";
import { buttonVariants, Container, cn } from "@albayan/ui";
import { getMessages } from "@albayan/i18n";
import { publicCatalogueProjects } from "@albayan/api-client/fetch";
import { CatalogueImage } from "@/components/catalogue/image";
import { HeroArt, glyphFor } from "@/components/site/graphics";
import { getBrands, getCategories, getContent, getSettings, tags } from "@/lib/api.server";
import { list, obj, text } from "@/lib/content";
import { assertLocale, localePath } from "@/lib/locale";
import { buildMetadata } from "@/lib/seo";
import { loc } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const settings = await getSettings();
  const locale = assertLocale((await params).locale, settings);
  const blocks = await getContent(["home.hero"]);
  const m = getMessages(locale);
  return buildMetadata({ settings, locale, path: "/", title: `${m.meta.siteName} | ${m.meta.tagline}`, description: text(blocks, "home.hero", "intro", locale).text });
}

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const settings = await getSettings();
  const locale = assertLocale((await params).locale, settings);
  const m = getMessages(locale);
  const [blocks, categories, brands, projects] = await Promise.all([
    getContent(["home.hero", "home.sections", "about.company"]),
    getCategories(true),
    getBrands(),
    publicCatalogueProjects({ pageSize: 3 } as never, tags("projects")),
  ]);
  const hero = (f: string, fb: string) => text(blocks, "home.hero", f, locale, fb);
  const sec = (k: string) => obj(blocks, "home.sections", k, locale) ?? {};
  const topCategories = categories.filter((c) => !c.parentSlug);
  const featured = ["abdos", "borosil"].flatMap((slug) => brands.filter((b) => b.slug === slug));
  const about = list<string>(blocks, "about.company", "paragraphs", locale);
  const headline = hero("headline", m.meta.tagline);
  const facts = [
    { n: "2020", label: m.home.factSince },
    { n: String(brands.length), label: m.home.factBrands },
    { n: String(topCategories.length), label: m.home.factCategories },
  ];

  return (
    <>
      <section className="blueprint relative overflow-hidden bg-gradient-to-b from-mint to-white">
        <Container className="grid items-center gap-8 py-10 lg:grid-cols-[1.05fr_1fr] lg:py-14">
          <div className="space-y-5">
            <p className="rise inline-flex items-center gap-2 text-sm font-bold uppercase tracking-[0.14em] text-teal"><span aria-hidden className="h-px w-8 bg-teal" />{m.home.eyebrow}</p>
            <h1 className="rise text-4xl font-bold leading-[1.1] tracking-tight text-navy sm:text-5xl" style={{ ["--d" as string]: "0.08s" }} lang={headline.lang}>{headline.text}</h1>
            <p className="rise max-w-xl text-lg text-muted" style={{ ["--d" as string]: "0.16s" }} lang={hero("intro", "").lang}>{hero("intro", "").text}</p>
            <div className="rise flex flex-col gap-3 sm:flex-row" style={{ ["--d" as string]: "0.24s" }}>
              <Link href={localePath(locale, "/lab-products")} className={cn(buttonVariants({ variant: "navy", size: "lg" }), "flex-1 sm:flex-none")}>
                <FlaskConical className="size-5" aria-hidden /> {hero("primaryCta", m.nav.labProducts).text}
              </Link>
              <Link href={localePath(locale, "/furniture")} className={cn(buttonVariants({ variant: "primary", size: "lg" }), "flex-1 sm:flex-none")}>
                <Armchair className="size-5" aria-hidden /> {hero("secondaryCta", m.nav.furniture).text}
              </Link>
            </div>
            <dl className="rise flex flex-wrap gap-x-8 gap-y-3 border-t border-teal/20 pt-5" style={{ ["--d" as string]: "0.34s" }}>
              {facts.map((f) => (
                <div key={f.label}><dt className="sr-only">{f.label}</dt><dd className="leading-tight"><span className="block text-2xl font-bold text-navy" dir="ltr">{f.n}</span><span className="text-sm text-muted">{f.label}</span></dd></div>
              ))}
            </dl>
          </div>
          <div className="relative mx-auto w-full max-w-xl">
            <HeroArt className="bob w-full" />
          </div>
        </Container>
      </section>

      <Container as="section" className="grid gap-4 py-8 md:grid-cols-2">
        {[
          { href: "/lab-products", Icon: FlaskConical, title: sec("labProducts").title ?? m.home.labTitle, body: sec("labProducts").body, cta: sec("labProducts").cta },
          { href: "/furniture", Icon: Armchair, title: sec("furniture").title ?? m.nav.furniture, body: sec("furniture").body, cta: sec("furniture").cta },
        ].map(({ href, Icon, title, body, cta }) => (
          <Link key={href} href={localePath(locale, href)} className="lift reveal group flex items-start gap-5 rounded-lg border border-line bg-white p-6 shadow-card">
            <span className="grid size-14 shrink-0 place-items-center rounded-lg bg-mint text-teal transition-colors group-hover:bg-teal group-hover:text-white"><Icon className="size-7" aria-hidden /></span>
            <span className="min-w-0">
              <span className="block text-xl font-semibold text-navy">{title}</span>
              {body ? <span className="mt-1 block text-muted">{body}</span> : null}
              {cta ? <span className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-teal">{cta}<ArrowRight className="size-4 transition-transform group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1" aria-hidden /></span> : null}
            </span>
          </Link>
        ))}
      </Container>

      <Container as="section" className="py-8">
        <div className="mb-5 flex items-end justify-between gap-4">
          <h2 className="text-2xl font-bold text-navy">{m.home.categoriesTitle}</h2>
          <Link href={localePath(locale, "/lab-products")} className="inline-flex items-center gap-1 text-sm font-semibold text-teal hover:underline">{m.common.viewAll}<ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></Link>
        </div>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {topCategories.map((c) => {
            const name = loc(c, "name", locale);
            const desc = loc(c, "description", locale);
            const Icon = glyphFor(c.slug);
            return (
              <li key={c.id} className="lift reveal group relative flex gap-4 rounded-lg border border-line bg-white p-5 shadow-card">
                <span className="grid size-12 shrink-0 place-items-center rounded-md bg-mint text-teal transition-colors group-hover:bg-teal group-hover:text-white"><Icon className="size-6" strokeWidth={1.7} aria-hidden /></span>
                <div className="min-w-0">
                  <h3 className="font-semibold leading-snug text-navy"><Link href={localePath(locale, `/lab-products/${c.slug}`)} className="after:absolute after:inset-0" lang={name.lang}>{name.text}</Link></h3>
                  {desc.text ? <p className="mt-1 line-clamp-2 text-sm text-muted" lang={desc.lang}>{desc.text}</p> : null}
                </div>
              </li>
            );
          })}
        </ul>
      </Container>

      {featured.length > 0 ? (
        <section className="blueprint bg-surface-alt py-10">
          <Container className="grid gap-5 md:grid-cols-2">
            {featured.map((b) => {
              const name = loc(b, "name", locale);
              const desc = loc(b, "description", locale);
              return (
                <article key={b.id} className="lift reveal flex flex-col gap-3 rounded-lg border border-line bg-white p-6 shadow-card">
                  <h2 className="text-xl font-bold text-navy" lang={name.lang}>{name.text}</h2>
                  <p className="line-clamp-3 flex-1 text-muted" lang={desc.lang}>{desc.text}</p>
                  <Link href={localePath(locale, `/brands/${b.slug}`)} className={cn(buttonVariants({ variant: "outline" }), "self-start")}>{m.home.viewBrand}</Link>
                </article>
              );
            })}
          </Container>
        </section>
      ) : null}

      {projects.items.length > 0 ? (
        <Container as="section" className="py-10">
          <div className="mb-5 flex items-end justify-between">
            <h2 className="text-2xl font-bold text-navy">{m.projects.title}</h2>
            <Link href={localePath(locale, "/projects")} className="text-sm font-semibold text-teal hover:underline">{m.common.viewAll}</Link>
          </div>
          <ul className="grid gap-5 sm:grid-cols-3">
            {projects.items.map((p) => {
              const t = loc(p, "title", locale);
              return (
                <li key={p.id} className="lift reveal group relative overflow-hidden rounded-lg border border-line bg-white shadow-card">
                  <CatalogueImage image={p.image} kind="HOME" locale={locale} fallbackAlt={t.text} sizes="(min-width:640px) 30vw, 90vw" />
                  <div className="p-4">
                    <h3 className="font-semibold text-navy"><Link href={localePath(locale, `/projects/${p.slug}`)} className="after:absolute after:inset-0" lang={t.lang}>{t.text}</Link></h3>
                    <p className="text-sm text-muted">{p.city}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </Container>
      ) : null}

      {about.length > 0 ? (
        <section className="bg-mint py-10">
          <Container className="grid gap-6 lg:grid-cols-[1fr_2fr] lg:items-start">
            <h2 className="text-2xl font-bold text-navy">{text(blocks, "about.company", "title", locale, m.nav.about).text}</h2>
            <div className="space-y-3 text-lg text-navy/90">{about.map((p, i) => <p key={i}>{p}</p>)}</div>
          </Container>
        </section>
      ) : null}

      <Container as="section" className="py-10">
        <div className="relative overflow-hidden rounded-lg bg-navy p-8 text-white">
          <div className="relative flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-2xl font-bold">{sec("sendList").title ?? m.home.quoteTitle}</h2>
              <p className="mt-1 text-white/85">{sec("sendList").body ?? m.home.quoteBody}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href={localePath(locale, "/quote?type=LAB_PRODUCTS")} className={cn(buttonVariants({ size: "lg" }), "bg-white text-navy hover:bg-mint")}>
                <FileUp className="size-5" aria-hidden /> {sec("sendList").cta ?? m.home.sendList}
              </Link>
              <Link href={localePath(locale, "/quote?type=FURNITURE_PROJECT")} className={buttonVariants({ size: "lg" })}>{m.furniture.planYourSpace}</Link>
            </div>
          </div>
        </div>
      </Container>
    </>
  );
}
