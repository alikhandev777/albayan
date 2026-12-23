"use client";
import { useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { systemAdminAudit } from "@albayan/api-client/fetch";
import { formatDateTime } from "@albayan/i18n";
import { Alert, Button, EmptyState, Input, Skeleton, Table, Td, Th } from "@albayan/ui";
import { PageTitle, describeError } from "@/lib/ui-helpers";

export default function AuditPage() {
  const [entityType, setEntityType] = useState("");
  const [action, setAction] = useState("");
  const params = { ...(entityType ? { entityType } : {}), ...(action ? { action } : {}) };
  const q = useInfiniteQuery({
    queryKey: ["admin", "audit", params],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => systemAdminAudit({ ...params, limit: 50, ...(pageParam ? { cursor: pageParam } : {}) } as never),
    getNextPageParam: (l) => (l.hasMore ? (l.nextCursor ?? undefined) : undefined),
  });
  const rows = q.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <div>
      <PageTitle title="Audit log" />
      <div className="mb-4 flex flex-wrap gap-3">
        <Input aria-label="Entity type" placeholder="Entity (e.g. product, rfq)" value={entityType} onChange={(e) => setEntityType(e.target.value)} className="max-w-xs" />
        <Input aria-label="Action" placeholder="Action (e.g. RFQ_STATUS_CHANGED)" value={action} onChange={(e) => setAction(e.target.value)} className="max-w-xs" />
      </div>
      {q.isPending ? <Skeleton className="h-64" /> : null}
      {q.isError ? <Alert tone="danger" role="alert">{describeError(q.error)}</Alert> : null}
      {q.isSuccess && rows.length === 0 ? <EmptyState title="No audit entries" /> : null}
      {rows.length > 0 ? (
        <>
          <Table aria-label="Audit log">
            <thead><tr><Th>When (Riyadh)</Th><Th>Who</Th><Th>Action</Th><Th>Entity</Th><Th>Details</Th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}><Td className="whitespace-nowrap">{formatDateTime(r.createdAt, "en")}</Td><Td>{r.actorName ?? "—"}</Td><Td><span className="font-mono text-xs">{r.action}</span></Td><Td>{r.entityType}{r.entityId ? <span className="block font-mono text-xs text-muted" dir="ltr">{r.entityId}</span> : null}</Td>
                <Td className="max-w-md"><code className="block truncate text-xs" title={JSON.stringify(r.summary)}>{r.summary ? JSON.stringify(r.summary) : ""}</code></Td></tr>))}</tbody>
          </Table>
          <div className="mt-4 text-center">{q.hasNextPage ? <Button variant="outline" loading={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>Load older entries</Button> : <p className="text-sm text-muted">End of log</p>}</div>
        </>
      ) : null}
    </div>
  );
}
