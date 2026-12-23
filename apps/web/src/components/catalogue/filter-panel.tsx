import Link from "next/link";
import type { ProductFacetsDto } from "@albayan/api-client";
import type { Locale, Messages } from "@albayan/i18n";
import { loc, qs } from "@/lib/utils";
import { cn } from "@albayan/ui";

type Current = { q?: string | undefined; brand?: string | undefined; category?: string | undefined; sterility?: string | undefined; material?: string | undefined };

/**
 * Server-rendered, link-based filters: no JS needed, every combination is a shareable URL, and only facets that exist
 * in the actual product data are offered (no meaningless filters).
 */
export function FilterPanel({ facets, current, basePath, locale, m }: { facets: ProductFacetsDto; current: Current; basePath: string; locale: Locale; m: Messages }) {
  const href = (patch: Partial<Current>) => `${basePath}${qs({ ...current, ...patch, page: undefined })}`;
  const groups: Array<{ key: keyof Current; title: string; options: Array<{ value: string; label: string; count: number; lang?: string | undefined }> }> = [
    { key: "brand", title: m.filters.brand, options: facets.brands.map((b) => ({ value: b.slug, label: loc(b, "name", locale).text, count: b.count, lang: loc(b, "name", locale).lang })) },
    { key: "category", title: m.filters.category, options: facets.categories.map((c) => ({ value: c.slug, label: loc(c, "name", locale).text, count: c.count, lang: loc(c, "name", locale).lang })) },
    { key: "sterility", title: m.filters.sterility, options: facets.sterility.map((s) => ({ value: s.value, label: s.label, count: s.count })) },
    { key: "material", title: m.filters.material, options: facets.material.map((s) => ({ value: s.value, label: s.label, count: s.count })) },
  ];
  const active = Object.entries(current).some(([k, v]) => k !== "q" && v);
  return (
    <aside aria-label={m.filters.title} className="space-y-6">
      <h2 className="text-lg font-semibold text-navy">{m.filters.title}</h2>
      {active ? <Link href={href({ brand: undefined, category: undefined, sterility: undefined, material: undefined })} className="text-sm font-semibold text-teal underline">{m.filters.clear}</Link> : null}
      {groups.filter((g) => g.options.length > 0).map((g) => (
        <section key={g.key} aria-labelledby={`f-${g.key}`}>
          <h3 id={`f-${g.key}`} className="mb-2 text-sm font-bold uppercase tracking-wide text-muted">{g.title}</h3>
          <ul className="space-y-1">
            {g.options.map((o) => {
              const on = current[g.key] === o.value;
              return (
                <li key={o.value}>
                  <Link href={href({ [g.key]: on ? undefined : o.value })} aria-current={on ? "true" : undefined} lang={o.lang}
                    className={cn("flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-mint", on ? "bg-mint font-semibold text-teal-dark" : "text-navy")}>
                    <span>{o.label}</span>
                    <span className="text-xs text-muted" dir="ltr">{o.count}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </aside>
  );
}
