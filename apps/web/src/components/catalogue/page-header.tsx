import type { ReactNode } from "react";
import { Breadcrumb, Container, type Crumb } from "@albayan/ui";
import Link from "next/link";

export function PageHeader({ crumbs, crumbLabel, title, children, titleLang }: { crumbs?: Crumb[]; crumbLabel: string; title: string; children?: ReactNode; titleLang?: string | undefined }) {
  return (
    <div className="border-b border-line bg-gradient-to-b from-mint/70 to-white">
      <Container className="space-y-4 py-6 lg:py-8">
        {crumbs && crumbs.length > 1 ? <Breadcrumb items={crumbs} label={crumbLabel} LinkComponent={Link} /> : null}
        <h1 className="text-3xl font-bold tracking-tight text-navy sm:text-4xl" lang={titleLang}>{title}</h1>
        {children ? <div className="max-w-3xl text-lg text-muted">{children}</div> : null}
      </Container>
    </div>
  );
}
