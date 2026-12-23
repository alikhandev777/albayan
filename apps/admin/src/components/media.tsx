"use client";
import { useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Upload } from "lucide-react";
import { ApiError } from "@albayan/api-client";
import { systemAdminListMedia, uploadsAuthorizeMedia, uploadsFinalizeMedia } from "@albayan/api-client/fetch";
import { UPLOAD_TYPES, extensionOf, type AllowedMime } from "@albayan/validation";
import { Alert, Button, Dialog, DialogContent, DialogTrigger, Input, Skeleton } from "@albayan/ui";
import { describeError, notify } from "@/lib/ui-helpers";

const MIME_BY_EXT = Object.fromEntries((Object.entries(UPLOAD_TYPES) as Array<[AllowedMime, { extensions: readonly string[] }]>).flatMap(([m, t]) => t.extensions.map((e) => [e, m]))) as Record<string, AllowedMime>;

/** authorize -> direct PUT to object storage -> finalize (server verifies size, type and magic bytes). */
export async function uploadPublicMedia(file: File): Promise<{ mediaId: string }> {
  const mime = MIME_BY_EXT[extensionOf(file.name)];
  if (!mime) throw new Error(`${file.name}: unsupported file type`);
  const auth = await uploadsAuthorizeMedia({ filename: file.name, mimeType: mime, sizeBytes: file.size });
  const put = await fetch(auth.upload.url, { method: "PUT", headers: auth.upload.headers, body: file });
  if (!put.ok) throw new Error(`Upload to storage failed (${put.status})`);
  const fin = await uploadsFinalizeMedia(auth.uploadId, { uploadToken: auth.uploadToken });
  return { mediaId: fin.mediaId };
}

export function MediaPicker({ onPick, label = "Choose from library", imagesOnly = true }: { onPick: (m: { id: string; filename: string; url: string | null }) => void; label?: string; imagesOnly?: boolean }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const list = useQuery({ queryKey: ["admin", "media", { q }], queryFn: () => systemAdminListMedia({ page: 1, pageSize: 48, ...(q ? { q } : {}) } as never), enabled: open });

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    try {
      for (const f of Array.from(files)) await uploadPublicMedia(f);
      notify.ok("Uploaded");
      await qc.invalidateQueries({ queryKey: ["admin", "media"] });
    } catch (e) {
      notify.fail(e instanceof ApiError ? e : new Error(e instanceof Error ? e.message : "Upload failed"));
    } finally { setBusy(false); }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><Button variant="outline" size="sm">{label}</Button></DialogTrigger>
      <DialogContent title="Media library" className="max-w-3xl">
        <div className="mb-4 flex flex-wrap gap-2">
          <Input aria-label="Search media" placeholder="Search file names" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-xs" />
          <Button variant="navy" size="sm" loading={busy} onClick={() => input.current?.click()}><Upload className="size-4" aria-hidden />Upload</Button>
          <input ref={input} type="file" multiple hidden accept=".jpg,.jpeg,.png,.webp,.pdf,.xlsx,.xls" onChange={(e) => { void upload(e.target.files); e.target.value = ""; }} />
        </div>
        {list.isPending ? <Skeleton className="h-40" /> : null}
        {list.isError ? <Alert tone="danger">{describeError(list.error)}</Alert> : null}
        <ul className="grid max-h-[55dvh] grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-3 md:grid-cols-4">
          {list.data?.items.filter((m) => !imagesOnly || m.mimeType.startsWith("image/")).map((m) => (
            <li key={m.id}>
              <button type="button" onClick={() => { onPick({ id: m.id, filename: m.originalFilename, url: m.url }); setOpen(false); }} className="block w-full overflow-hidden rounded-md border border-line text-start hover:border-teal">
                {m.url && m.mimeType.startsWith("image/") ? (<img src={m.url} alt={m.altEn ?? m.originalFilename} className="aspect-square w-full bg-mint object-contain" />) : <div className="grid aspect-square place-items-center bg-mint text-xs">{m.mimeType}</div>}
                <span className="block truncate px-2 py-1 text-xs">{m.originalFilename}</span>
              </button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
