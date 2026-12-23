"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { systemAdminDashboard } from "@albayan/api-client/fetch";
import { Alert, Skeleton } from "@albayan/ui";
import { PageTitle, StatusBadge, describeError } from "@/lib/ui-helpers";

const Stat = ({ label, value, href }: { label: string; value: number; href?: string }) => {
  const body = (<><p className="text-3xl font-bold text-navy" dir="ltr">{value}</p><p className="text-sm font-semibold text-muted">{label}</p></>);
  return href ? <Link href={href} className="block rounded-lg border border-line bg-white p-5 shadow-card hover:border-teal">{body}</Link> : <div className="rounded-lg border border-line bg-white p-5 shadow-card">{body}</div>;
};

export default function DashboardPage() {
  const q = useQuery({ queryKey: ["admin", "dashboard"], queryFn: () => systemAdminDashboard(), refetchInterval: 60_000 });
  if (q.isPending) return <Skeleton className="h-64" />;
  if (q.isError) return <Alert tone="danger" role="alert">{describeError(q.error)}</Alert>;
  const { rfqs, catalogue } = q.data;
  return (
    <div className="space-y-8">
      <PageTitle title="Dashboard" />
      {rfqs ? (
        <section aria-labelledby="rq" className="space-y-4">
          <h2 id="rq" className="text-lg font-bold text-navy">Quotation requests</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Received today" value={rfqs.today} href="/rfqs" />
            <Stat label="Last 7 days" value={rfqs.thisWeek} href="/rfqs" />
            <Stat label="Awaiting review" value={rfqs.byStatus.SUBMITTED ?? 0} href="/rfqs?status=SUBMITTED" />
            <Stat label="Need information" value={rfqs.byStatus.NEEDS_INFORMATION ?? 0} href="/rfqs" />
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-lg border border-line bg-white p-5"><h3 className="mb-3 font-semibold text-navy">By status</h3>
              <ul className="space-y-1">{Object.entries(rfqs.byStatus).map(([s, n]) => <li key={s} className="flex items-center justify-between"><StatusBadge status={s} /><span dir="ltr">{n}</span></li>)}</ul></div>
            <div className="rounded-lg border border-line bg-white p-5"><h3 className="mb-3 font-semibold text-navy">By type</h3>
              <ul className="space-y-1">{Object.entries(rfqs.byType).map(([s, n]) => <li key={s} className="flex justify-between"><span>{s.replaceAll("_", " ").toLowerCase()}</span><span dir="ltr">{n}</span></li>)}</ul></div>
          </div>
          <div className="rounded-lg border border-line bg-white p-5"><h3 className="mb-3 font-semibold text-navy">Most requested items (90 days)</h3>
            {rfqs.topRequested.length === 0 ? <p className="text-muted">No data yet.</p> : <ol className="list-decimal space-y-1 ps-5">{rfqs.topRequested.map((t) => <li key={`${t.name}-${t.code}`}>{t.name} {t.code ? <span className="font-mono text-xs text-muted" dir="ltr">({t.code})</span> : null} — <b dir="ltr">{t.count}</b></li>)}</ol>}</div>
        </section>
      ) : null}
      {catalogue ? (
        <section aria-labelledby="ct" className="space-y-4">
          <h2 id="ct" className="text-lg font-bold text-navy">Catalogue health</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Stat label="Published products" value={catalogue.productsPublished} href="/products?status=PUBLISHED" />
            <Stat label="Drafts" value={catalogue.productsDraft} href="/products?status=DRAFT" />
            <Stat label="Unverified" value={catalogue.unverified} href="/products?verification=PENDING" />
            <Stat label="Missing Arabic" value={catalogue.missingArabic} href="/products?missingTranslation=true" />
            <Stat label="Missing images" value={catalogue.missingMedia} href="/products?missingMedia=true" />
          </div>
        </section>
      ) : null}
    </div>
  );
}
