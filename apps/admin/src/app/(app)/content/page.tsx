"use client";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { systemAdminListContent, systemAdminUpsertContent } from "@albayan/api-client/fetch";
import { Alert, Button, Input, Select, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger, Textarea } from "@albayan/ui";
import { ConflictBanner, PageTitle, StatusBadge, describeError, isConflict, notify } from "@/lib/ui-helpers";

type Block = Awaited<ReturnType<typeof systemAdminListContent>>["items"][number];

export default function ContentPage() {
  const q = useQuery({ queryKey: ["admin", "content"], queryFn: () => systemAdminListContent() });
  const [sel, setSel] = useState<string>("");
  const [newKey, setNewKey] = useState("");
  if (q.isPending) return <Skeleton className="h-64" />;
  if (q.isError) return <Alert tone="danger" role="alert">{describeError(q.error)}</Alert>;
  const current = q.data.items.find((b) => b.key === sel) ?? null;
  return (
    <div>
      <PageTitle title="Website content" />
      <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
        <nav aria-label="Content blocks" className="space-y-1">
          {q.data.items.map((b) => (
            <button key={b.key} type="button" onClick={() => setSel(b.key)} aria-current={b.key === sel ? "true" : undefined} className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-start text-sm font-semibold hover:bg-mint ${b.key === sel ? "bg-mint text-teal-dark" : "text-navy"}`}>
              <span className="font-mono text-xs">{b.key}</span><StatusBadge status={b.status} />
            </button>
          ))}
          <div className="flex gap-2 pt-3"><Input aria-label="New block key" placeholder="new.block.key" value={newKey} onChange={(e) => setNewKey(e.target.value)} className="h-9 text-sm" />
            <Button size="sm" variant="outline" disabled={!/^[a-z0-9]+([._-][a-z0-9]+)*$/.test(newKey)} onClick={() => { setSel(newKey); }}>Add</Button></div>
        </nav>
        <div>{sel ? <BlockEditor key={`${sel}:${current?.version ?? 0}`} blockKey={sel} block={current} /> : <Alert tone="info">Choose a block to edit.</Alert>}</div>
      </div>
    </div>
  );
}

function BlockEditor({ blockKey, block }: { blockKey: string; block: Block | null }) {
  const qc = useQueryClient();
  const [en, setEn] = useState(JSON.stringify(block?.contentEn ?? {}, null, 2));
  const [ar, setAr] = useState(JSON.stringify(block?.contentAr ?? {}, null, 2));
  const [status, setStatus] = useState<string>(block?.status ?? "DRAFT");
  const [err, setErr] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const [busy, setBusy] = useState(false);
  const dirty = useMemo(() => en !== JSON.stringify(block?.contentEn ?? {}, null, 2) || ar !== JSON.stringify(block?.contentAr ?? {}, null, 2) || status !== (block?.status ?? "DRAFT"), [en, ar, status, block]);

  async function save() {
    setErr(null); setConflict(false);
    let contentEn: Record<string, unknown>; let contentAr: Record<string, unknown>;
    try { contentEn = JSON.parse(en); contentAr = JSON.parse(ar); } catch { return setErr("One of the content fields is not valid JSON."); }
    setBusy(true);
    try {
      await systemAdminUpsertContent(blockKey, { contentEn, contentAr, status: status as never, ...(block ? { version: block.version } : {}) });
      notify.ok("Content saved");
      await qc.invalidateQueries({ queryKey: ["admin", "content"] });
    } catch (e) { if (isConflict(e)) setConflict(true); else setErr(describeError(e)); } finally { setBusy(false); }
  }

  return (
    <div className="space-y-4 rounded-lg border border-line bg-white p-5">
      <h2 className="font-mono text-lg font-bold text-navy">{blockKey}</h2>
      {conflict ? <ConflictBanner onReload={() => void qc.invalidateQueries({ queryKey: ["admin", "content"] })} /> : null}
      {err ? <Alert tone="danger" role="alert">{err}</Alert> : null}
      <label className="block max-w-xs text-sm font-semibold text-navy">Status
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="mt-1 font-normal"><option value="DRAFT">Draft (not public)</option><option value="PUBLISHED">Published</option><option value="ARCHIVED">Archived</option></Select></label>
      <Tabs defaultValue="en">
        <TabsList><TabsTrigger value="en">English</TabsTrigger><TabsTrigger value="ar" lang="ar">العربية</TabsTrigger></TabsList>
        <TabsContent value="en"><Textarea aria-label="English content (JSON)" dir="ltr" rows={18} value={en} onChange={(e) => setEn(e.target.value)} className="font-mono text-sm" /></TabsContent>
        <TabsContent value="ar"><Textarea aria-label="Arabic content (JSON)" dir="rtl" rows={18} value={ar} onChange={(e) => setAr(e.target.value)} className="font-mono text-sm" /></TabsContent>
      </Tabs>
      <Button loading={busy} disabled={!dirty && !!block} onClick={() => void save()}>Save content</Button>
    </div>
  );
}
