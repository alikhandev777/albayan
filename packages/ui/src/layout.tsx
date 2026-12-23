import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "./cn";

export function Container({ className, children, as: Tag = "div" }: { className?: string; children: React.ReactNode; as?: "div" | "section" | "header" | "footer" | "nav" }) {
  return <Tag className={cn("mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8", className)}>{children}</Tag>;
}

export type Crumb = { label: string; href?: string };

export function Breadcrumb({ items, label, LinkComponent = "a" as unknown as React.ElementType }: { items: Crumb[]; label: string; LinkComponent?: React.ElementType }) {
  return (
    <nav aria-label={label} className="text-sm text-muted">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {items.map((c, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${c.label}-${i}`} className="flex items-center gap-2">
              {c.href && !last ? <LinkComponent href={c.href} className="text-teal hover:underline">{c.label}</LinkComponent> : <span aria-current={last ? "page" : undefined} className={last ? "font-semibold text-navy" : ""}>{c.label}</span>}
              {!last ? <ChevronRight className="size-4 rtl:rotate-180" aria-hidden /> : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Page-number pagination. `hrefFor` builds shareable URLs (page lives in the query string). */
export function Pagination({ page, totalPages, hrefFor, labels, LinkComponent = "a" as unknown as React.ElementType }: { page: number; totalPages: number; hrefFor: (p: number) => string; labels: { nav: string; previous: string; next: string; page: string }; LinkComponent?: React.ElementType }) {
  if (totalPages <= 1) return null;
  const pages = windowed(page, totalPages);
  const base = "inline-flex h-10 min-w-10 items-center justify-center rounded-md border px-3 text-sm font-semibold";
  return (
    <nav aria-label={labels.nav} className="flex flex-wrap items-center justify-center gap-2">
      {page > 1 ? (
        <LinkComponent href={hrefFor(page - 1)} rel="prev" className={cn(base, "border-navy/30 text-navy hover:bg-mint")}>
          <ChevronLeft className="size-4 rtl:rotate-180" aria-hidden /> {labels.previous}
        </LinkComponent>
      ) : null}
      {pages.map((p, i) =>
        p === "…" ? (
          <span key={`gap-${i}`} aria-hidden className="px-1 text-muted">…</span>
        ) : (
          <LinkComponent key={p} href={hrefFor(p)} aria-current={p === page ? "page" : undefined} aria-label={labels.page.replace("{n}", String(p))} className={cn(base, p === page ? "border-teal bg-teal text-white" : "border-navy/30 text-navy hover:bg-mint")}>
            {p}
          </LinkComponent>
        ),
      )}
      {page < totalPages ? (
        <LinkComponent href={hrefFor(page + 1)} rel="next" className={cn(base, "border-navy/30 text-navy hover:bg-mint")}>
          {labels.next} <ChevronRight className="size-4 rtl:rotate-180" aria-hidden />
        </LinkComponent>
      ) : null}
    </nav>
  );
}

function windowed(page: number, total: number): Array<number | "…"> {
  const set = new Set([1, total, page, page - 1, page + 1].filter((n) => n >= 1 && n <= total));
  const sorted = [...set].sort((a, b) => a - b);
  const out: Array<number | "…"> = [];
  sorted.forEach((n, i) => {
    const prev = sorted[i - 1];
    if (prev !== undefined && n - prev > 1) out.push("…");
    out.push(n);
  });
  return out;
}

/** Technical codes (item codes, models, phone numbers, dimensions) stay left-to-right inside RTL text. */
export function Ltr({ children, className }: { children: React.ReactNode; className?: string }) {
  return <bdi dir="ltr" className={cn("ltr-text", className)}>{children}</bdi>;
}

export function Table({ className, ...p }: React.TableHTMLAttributes<HTMLTableElement>) {
  return (
    // A scrollable region must be keyboard-focusable so keyboard users can scroll wide tables (WCAG 2.1.1).
    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <div className="w-full overflow-x-auto rounded-md border border-line" tabIndex={0} role="region" aria-label={p["aria-label"] ?? "Table"}>
      <table className={cn("w-full min-w-max border-collapse text-start text-sm", className)} {...p} />
    </div>
  );
}
export const Th = ({ className, ...p }: React.ThHTMLAttributes<HTMLTableCellElement>) => (
  <th scope="col" className={cn("bg-surface-alt px-3 py-2.5 text-start font-semibold text-navy", className)} {...p} />
);
export const Td = ({ className, ...p }: React.TdHTMLAttributes<HTMLTableCellElement>) => (
  <td className={cn("border-t border-line px-3 py-2.5 align-top", className)} {...p} />
);
