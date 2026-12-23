import type { ReactNode } from "react";
import Link from "next/link";
import { Breadcrumb, Container, cn, type Crumb } from "@albayan/ui";

/**
 * Inner-page banner. Same drawing-paper language as the home hero, at a smaller scale: breadcrumb, optional
 * eyebrow, large title, intro, optional meta chips (live counts) and actions aligned to the reading end.
 */
export function PageHeader({
  crumbs, crumbLabel, title, children, titleLang, eyebrow, meta, actions, className,
}: {
  crumbs?: Crumb[];
  crumbLabel: string;
  title: string;
  children?: ReactNode;
  titleLang?: string | undefined;
  eyebrow?: string;
  meta?: string[];
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("blueprint relative overflow-hidden border-b border-line bg-gradient-to-b from-mint via-mint-soft to-white", className)}>
      <svg aria-hidden viewBox="0 0 220 220" className="pointer-events-none absolute -end-10 -top-10 hidden size-64 text-teal/25 lg:block" fill="none" stroke="currentColor" strokeWidth="1">
        <circle cx="110" cy="110" r="70" /><circle cx="110" cy="110" r="100" strokeDasharray="3 5" /><path d="M110 0 V220 M0 110 H220" strokeDasharray="2 6" />
      </svg>
      <Container className="relative space-y-5 py-8 lg:py-12">
        {crumbs && crumbs.length > 1 ? <Breadcrumb items={crumbs} label={crumbLabel} LinkComponent={Link} /> : null}
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl space-y-3">
            {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
            <h1 className="text-3xl font-bold leading-tight tracking-tight text-navy sm:text-[2.75rem]" lang={titleLang}>{title}</h1>
            {children ? <div className="text-lg leading-relaxed text-muted">{children}</div> : null}
            {meta && meta.length > 0 ? (
              <ul className="flex flex-wrap gap-2 pt-1">
                {meta.map((x) => <li key={x} className="rounded-full border border-teal/25 bg-white/80 px-3 py-1 text-xs font-bold text-teal-dark">{x}</li>)}
              </ul>
            ) : null}
          </div>
          {actions ? <div className="flex shrink-0 flex-wrap gap-3">{actions}</div> : null}
        </div>
      </Container>
    </div>
  );
}
