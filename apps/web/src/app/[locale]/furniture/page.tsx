import Link from "next/link";
import { ArrowRight, CheckCircle2, PencilRuler } from "lucide-react";
import { Container, buttonVariants, cn } from "@albayan/ui";
import { fmt, getMessages } from "@albayan/i18n";
import { CatalogueImage } from "@/components/catalogue/image";
import { PageHeader } from "@/components/catalogue/page-header";
import { CtaBand } from "@/components/marketing/cta-band";
import { ProcessSteps } from "@/components/marketing/process-steps";
import { SectionHeading } from "@/components/marketing/section-heading";
import { getFurniture, getSettings } from "@/lib/api.server";
import { assertLocale, localePath } from "@/lib/locale";
import { buildMetadata } from "@/lib/seo";
import { loc } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const settings = await getSettings();
  const locale = assertLocale((await params).locale, settings);
  const m = getMessages(locale);
  return buildMetadata({ settings, locale, path: "/furniture", title: m.furniture.title, description: m.furniture.intro });
}

export default async function FurniturePage({ params }: { params: Promise<{ locale: string }> }) {
  const settings = await getSettings();
  const locale = assertLocale((await params).locale, settings);
  const m = getMessages(locale);
  const k = m.marketing;
  const items = await getFurniture();
  const needs = [k.furnitureNeed1, k.furnitureNeed2, k.furnitureNeed3, k.furnitureNeed4, k.furnitureNeed5];
  return (
    <>
      <PageHeader title={m.furniture.title} crumbLabel={m.common.breadcrumb} eyebrow={k.furnitureLineTag}
        crumbs={[{ label: m.common.home, href: localePath(locale) }, { label: m.furniture.title }]}
        meta={[fmt(k.furnitureHeroBadge, { count: items.length })]}
        actions={<Link href={localePath(locale, "/quote?type=FURNITURE_PROJECT")} className={buttonVariants({ size: "lg" })}><PencilRuler className="size-5" aria-hidden />{m.furniture.planYourSpace}</Link>}>
        <p>{m.furniture.intro}</p>
      </PageHeader>

      <Container as="section" className="grid gap-10 py-14 lg:grid-cols-[1fr_20rem] lg:py-20">
        <ul className="grid gap-6 md:grid-cols-2">
          {items.map((f, i) => {
            const name = loc(f, "name", locale);
            const sum = loc(f, "summary", locale);
            return (
              <li key={f.id} className={cn("lift group relative flex flex-col overflow-hidden rounded-xl border border-line bg-white shadow-card", i === 0 && "md:col-span-2 md:flex-row")}>
                <div className={cn("relative", i === 0 && "md:w-1/2")}>
                  <CatalogueImage image={f.image} kind={f.kind} locale={locale} fallbackAlt={name.text} sizes="(min-width:1024px) 30vw, 90vw" className={i === 0 ? "md:h-full" : undefined} />
                  <span aria-hidden className="absolute start-4 top-4 rounded-sm bg-navy px-2 py-0.5 font-mono text-xs font-bold text-white" dir="ltr">{String(i + 1).padStart(2, "0")}</span>
                </div>
                <div className={cn("flex flex-1 flex-col gap-3 p-6", i === 0 && "md:justify-center md:p-10")}>
                  <h2 className={cn("font-bold text-navy", i === 0 ? "text-2xl" : "text-xl")}>
                    <Link href={localePath(locale, `/furniture/${f.slug}`)} className="after:absolute after:inset-0 group-hover:text-teal-dark" lang={name.lang}>{name.text}</Link>
                  </h2>
                  <p className={cn("text-sm leading-relaxed text-muted", i === 0 ? "line-clamp-6" : "line-clamp-4")} lang={sum.lang}>{sum.text}</p>
                  <span className="mt-auto inline-flex items-center gap-1 pt-2 text-sm font-bold text-teal">{k.furnitureRangeCta}<ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5" aria-hidden /></span>
                </div>
              </li>
            );
          })}
        </ul>
        <aside className="lg:sticky lg:top-40 lg:self-start">
          <div className="sheet rounded-sm p-6">
            <h2 className="mb-4 text-lg font-bold text-navy">{k.furnitureNeedTitle}</h2>
            <ul className="space-y-3">
              {needs.map((n) => <li key={n} className="flex gap-2.5 text-[0.95rem] text-navy"><CheckCircle2 className="mt-0.5 size-5 shrink-0 text-teal" aria-hidden />{n}</li>)}
            </ul>
            <Link href={localePath(locale, "/quote?type=FURNITURE_PROJECT")} className={cn(buttonVariants({ variant: "navy" }), "mt-6 w-full")}>{m.furniture.planYourSpace}</Link>
          </div>
        </aside>
      </Container>

      <section className="blueprint border-y border-line bg-mint-soft py-14 lg:py-20">
        <Container>
          <SectionHeading eyebrow={k.processEyebrow} title={k.processTitle} body={k.processBody} />
          <ProcessSteps m={m} />
        </Container>
      </section>
      <CtaBand locale={locale} m={m} settings={settings} />
    </>
  );
}
