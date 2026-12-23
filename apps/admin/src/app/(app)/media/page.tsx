"use client";
import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Upload } from "lucide-react";
import { systemAdminDeleteMedia, systemAdminListMedia, systemAdminUpdateMedia } from "@albayan/api-client/fetch";
import { formatFileSize } from "@albayan/i18n";
import { Alert, Badge, Button, Input, Skeleton } from "@albayan/ui";
import { uploadPublicMedia } from "@/components/media";
import { PageTitle, describeError, notify } from "@/lib/ui-helpers";

export default function MediaPage() {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const list = useQuery({ queryKey: ["admin", "media", { q, page }], queryFn: () => systemAdminListMedia({ page, pageSize: 24, ...(q ? { q } : {}) } as never) });

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    try { for (const f of Array.from(files)) await uploadPublicMedia(f); notify.ok("Uploaded"); await qc.invalidateQueries({ queryKey: ["admin", "media"] }); }
    catch (e) { notify.fail(e); } finally { setBusy(false); }
  }

  return (
    <div>
      <PageTitle title="Media library">
        <Button loading={busy} onClick={() => input.current?.click()}><Upload className="size-4" aria-hidden />Upload files</Button>
        <input ref={input} type="file" multiple hidden accept=".jpg,.jpeg,.png,.webp,.pdf,.xlsx,.xls" onChange={(e) => { void upload(e.target.files); e.target.value = ""; }} />
      </PageTitle>
      <div className="mb-4 max-w-sm"><Input aria-label="Search files" placeholder="Search file names" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>
      {list.isPending ? <Skeleton className="h-64" /> : null}
      {list.isError ? <Alert tone="danger" role="alert">{describeError(list.error)}</Alert> : null}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {list.data?.items.map((m) => <MediaCard key={m.id} m={m} />)}
      </ul>
      {list.data && list.data.totalPages > 1 ? (
        <div className="mt-6 flex items-center justify-center gap-3"><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button><span className="text-sm" dir="ltr">{page} / {list.data.totalPages}</span><Button variant="outline" size="sm" disabled={page >= list.data.totalPages} onClick={() => setPage(page + 1)}>Next</Button></div>
      ) : null}
    </div>
  );
}

type M = Awaited<ReturnType<typeof systemAdminListMedia>>["items"][number];

function MediaCard({ m }: { m: M }) {
  const qc = useQueryClient();
  const [altEn, setAltEn] = useState(m.altEn ?? "");
  const [altAr, setAltAr] = useState(m.altAr ?? "");
  const dirty = altEn !== (m.altEn ?? "") || altAr !== (m.altAr ?? "");
  return (
    <li className="space-y-2 rounded-lg border border-line bg-white p-3">
      {m.url && m.mimeType.startsWith("image/") ? (<img src={m.url} alt={m.altEn ?? m.originalFilename} className="aspect-[4/3] w-full rounded bg-mint object-contain" />) : <div className="grid aspect-[4/3] place-items-center rounded bg-mint text-sm">{m.mimeType}</div>}
      <p className="truncate text-sm font-semibold" title={m.originalFilename}>{m.originalFilename}</p>
      <p className="text-xs text-muted">{formatFileSize(m.sizeBytes, "en")} {!m.altEn && m.mimeType.startsWith("image/") ? <Badge tone="warning">alt text missing</Badge> : null}</p>
      {m.mimeType.startsWith("image/") ? (
        <>
          <Input aria-label="Alt text (English)" placeholder="Describe the image (English)" value={altEn} onChange={(e) => setAltEn(e.target.value)} className="h-9 text-sm" maxLength={300} />
          <Input aria-label="Alt text (Arabic)" placeholder="وصف الصورة (العربية)" dir="rtl" value={altAr} onChange={(e) => setAltAr(e.target.value)} className="h-9 text-sm" maxLength={300} />
        </>
      ) : null}
      <div className="flex gap-2">
        {dirty ? <Button size="sm" onClick={async () => { try { await systemAdminUpdateMedia(m.id, { altEn: altEn || null, altAr: altAr || null } as never); notify.ok("Saved"); await qc.invalidateQueries({ queryKey: ["admin", "media"] }); } catch (e) { notify.fail(e); } }}>Save alt text</Button> : null}
        <Button size="sm" variant="ghost" onClick={async () => { if (!confirm("Delete this file? It is blocked if it is in use.")) return; try { await systemAdminDeleteMedia(m.id); notify.ok("Deleted"); await qc.invalidateQueries({ queryKey: ["admin", "media"] }); } catch (e) { notify.fail(e); } }}>Delete</Button>
      </div>
    </li>
  );
}
