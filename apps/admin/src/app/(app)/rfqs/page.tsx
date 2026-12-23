"use client";
import Link from "next/link";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Paperclip, Search } from "lucide-react";
import { rfqList } from "@albayan/api-client/fetch";
import { Alert, Button, EmptyState, Input, Select, Skeleton, Table, Td, Th } from "@albayan/ui";
import { formatDateTime } from "@albayan/i18n";
import { PageTitle, StatusBadge, describeError } from "@/lib/ui-helpers";

const STATUSES = ["SUBMITTED", "UNDER_REVIEW", "NEEDS_INFORMATION", "QUOTATION_PREPARED", "CONTACTED", "CLOSED_WON", "CLOSED_LOST", "CANCELLED"];
const TYPES = [["LAB_PRODUCTS", "Laboratory products"], ["FURNITURE_PROJECT", "Furniture project"], ["COMBINED", "Combined"], ["EQUIPMENT_SERVICE", "Equipment service"]] as const;

export default function RfqsPage() {
  const [f, setF] = useState({ q: "", status: "", type: "", city: "", from: "", to: "" });
  const [applied, setApplied] = useState(f);
  const params = Object.fromEntries(Object.entries(applied).filter(([, v]) => v));

  // Keyset (cursor) pagination: stable under concurrent inserts, no deep OFFSET scans.
  const query = useInfiniteQuery({
    queryKey: ["admin", "rfqs", params],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => rfqList({ ...params, limit: 25, ...(pageParam ? { cursor: pageParam } : {}) } as never),
    getNextPageParam: (last) => (last.hasMore ? (last.nextCursor ?? undefined) : undefined),
    refetchInterval: 60_000,
  });
  const rows = query.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div>
      <PageTitle title="Quotation requests" />
      <form className="mb-4 grid gap-3 md:grid-cols-6" role="search" onSubmit={(e) => { e.preventDefault(); setApplied(f); }}>
        <div className="relative md:col-span-2"><label htmlFor="q" className="sr-only">Search</label><Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input id="q" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} placeholder="Reference, name, phone, email, product code…" className="ps-9" /></div>
        <div><label htmlFor="st" className="sr-only">Status</label><Select id="st" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="">All statuses</option>{STATUSES.map((s) => <option key={s} value={s}>{s.replaceAll("_", " ").toLowerCase()}</option>)}</Select></div>
        <div><label htmlFor="ty" className="sr-only">Type</label><Select id="ty" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="">All types</option>{TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></div>
        <div><label htmlFor="ci" className="sr-only">City</label><Input id="ci" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} placeholder="City" /></div>
        <div className="flex gap-2"><Input aria-label="From date" type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /><Input aria-label="To date" type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></div>
        <div className="md:col-span-6 flex gap-2"><Button type="submit" variant="navy">Apply filters</Button>
          <Button type="button" variant="ghost" onClick={() => { const empty = { q: "", status: "", type: "", city: "", from: "", to: "" }; setF(empty); setApplied(empty); }}>Clear</Button></div>
      </form>
      {query.isError ? <Alert tone="danger" role="alert">{describeError(query.error)} <Button size="sm" variant="outline" onClick={() => void query.refetch()}>Retry</Button></Alert> : null}
      {query.isPending ? <div className="space-y-2" role="status" aria-label="Loading"><Skeleton className="h-10" /><Skeleton className="h-10" /><Skeleton className="h-10" /></div> : null}
      {query.isSuccess && rows.length === 0 ? <EmptyState title="No quotation requests">{Object.keys(params).length ? "No requests match these filters." : "Requests submitted from the website appear here."}</EmptyState> : null}
      {rows.length > 0 ? (
        <>
          <Table aria-label="Quotation requests">
            <thead><tr><Th>Reference</Th><Th>Received (Riyadh)</Th><Th>Customer</Th><Th>City</Th><Th>Type</Th><Th>Lines</Th><Th>Status</Th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-surface-alt">
                  <Td><Link href={`/rfqs/${r.id}`} className="font-mono font-semibold text-teal hover:underline">{r.referenceNumber}</Link></Td>
                  <Td>{formatDateTime(r.createdAt, "en")}</Td>
                  <Td><span className="font-semibold">{r.contactName}</span>{r.company ? <span className="block text-xs text-muted">{r.company}</span> : null}</Td>
                  <Td>{r.city}</Td>
                  <Td>{TYPES.find(([v]) => v === r.type)?.[1]}</Td>
                  <Td>{r.itemCount}{r.attachmentCount > 0 ? <span className="ms-2 inline-flex items-center gap-1 text-muted"><Paperclip className="size-3.5" aria-label={`${r.attachmentCount} attachments`} />{r.attachmentCount}</span> : null}</Td>
                  <Td><StatusBadge status={r.status} /></Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <div className="mt-4 text-center">{query.hasNextPage ? <Button variant="outline" loading={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>Load more</Button> : <p className="text-sm text-muted">End of results</p>}</div>
        </>
      ) : null}
    </div>
  );
}
