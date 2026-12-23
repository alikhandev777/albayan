"use client";
import { useId, useRef, useState } from "react";
import { FileText, ImageIcon, Loader2, RotateCw, Trash2, Upload } from "lucide-react";
import { ApiError, NetworkError } from "@albayan/api-client";
import { uploadsAuthorize, uploadsFinalize } from "@albayan/api-client/fetch";
import { UPLOAD_TYPES, extensionOf, isAllowedMime, type AllowedMime } from "@albayan/validation";
import { Alert, Button, Select, cn } from "@albayan/ui";
import { fmt, formatFileSize } from "@albayan/i18n";
import { useI18n } from "@/lib/i18n";
import { ATTACHMENT_PURPOSES, type AttachmentPurpose, type AttachmentState } from "@/lib/rfq-form";

const MAX_FILES = 10;
const MAX_IMAGE = 10 * 1024 * 1024;
const MAX_DOC = 20 * 1024 * 1024;

/** Browsers often report an empty/odd MIME for spreadsheets, so derive it from the extension. */
const MIME_BY_EXT: Record<string, AllowedMime> = Object.fromEntries(
  (Object.entries(UPLOAD_TYPES) as Array<[AllowedMime, { extensions: readonly string[] }]>).flatMap(([mime, t]) => t.extensions.map((e) => [e, mime])),
);

function put(url: string, file: File, headers: Record<string, string>, onProgress: (pct: number) => void): Promise<void> {
  // XHR (not fetch) because only XHR reports upload progress. The file never passes through our API.
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`storage ${xhr.status}`)));
    xhr.onerror = () => reject(new NetworkError());
    xhr.ontimeout = () => reject(new NetworkError());
    xhr.timeout = 10 * 60_000;
    xhr.send(file);
  });
}

type Props = { attachments: AttachmentState[]; onChange: (next: AttachmentState[]) => void; getLatest: () => AttachmentState[]; defaultPurpose: AttachmentPurpose; purposes?: AttachmentPurpose[]; hint?: string | undefined };

export function AttachmentsField({ attachments, onChange, getLatest, defaultPurpose, purposes = [...ATTACHMENT_PURPOSES], hint }: Props) {
  const { m, locale } = useI18n();
  const inputId = useId();
  const files = useRef(new Map<string, File>());
  const [problems, setProblems] = useState<string[]>([]);
  const [purpose, setPurpose] = useState<AttachmentPurpose>(defaultPurpose);

  const patch = (localId: string, change: Partial<AttachmentState>) => onChange(getLatest().map((a) => (a.localId === localId ? { ...a, ...change } : a)));

  async function run(localId: string, file: File, mime: AllowedMime, purposeValue: AttachmentPurpose) {
    patch(localId, { status: "uploading", progress: 0, error: undefined });
    try {
      const auth = await uploadsAuthorize({ filename: file.name, mimeType: mime, sizeBytes: file.size, purpose: purposeValue });
      await put(auth.upload.url, file, auth.upload.headers, (progress) => patch(localId, { progress }));
      const fin = await uploadsFinalize(auth.uploadId, { uploadToken: auth.uploadToken });
      patch(localId, { status: "done", progress: 100, uploadId: fin.uploadId, uploadToken: auth.uploadToken });
    } catch (e) {
      patch(localId, { status: "error", error: e instanceof ApiError ? e.message : m.quote.attachments.failed });
    }
  }

  function add(list: FileList | null) {
    if (!list) return;
    const found: string[] = [];
    const next = [...getLatest()];
    for (const file of Array.from(list)) {
      const mime = MIME_BY_EXT[extensionOf(file.name)];
      if (!mime || !isAllowedMime(mime)) { found.push(fmt(m.quote.attachments.badType, { name: file.name })); continue; }
      const max = UPLOAD_TYPES[mime].kind === "image" ? MAX_IMAGE : MAX_DOC;
      if (file.size > max || file.size === 0) { found.push(fmt(m.quote.attachments.tooLarge, { name: file.name, mb: max / 1024 / 1024 })); continue; }
      if (next.length >= MAX_FILES) { found.push(fmt(m.quote.validation.tooMany)); break; }
      const localId = crypto.randomUUID();
      files.current.set(localId, file);
      next.push({ localId, name: file.name, size: file.size, purpose, status: "uploading", progress: 0 });
      void Promise.resolve().then(() => run(localId, file, mime, purpose));
    }
    setProblems(found);
    onChange(next);
  }

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <label htmlFor={`${inputId}-purpose`} className="block text-sm font-semibold text-navy">{m.quote.attachments.purpose}</label>
        <Select id={`${inputId}-purpose`} value={purpose} onChange={(e) => setPurpose(e.target.value as AttachmentPurpose)} className="max-w-xs">
          {purposes.map((p) => <option key={p} value={p}>{m.quote.attachments.purposes[p]}</option>)}
        </Select>
      </div>
      <label htmlFor={inputId} className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed border-navy/30 bg-surface-alt px-4 py-8 text-center transition-colors hover:border-teal hover:bg-mint has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-teal"
        onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); add(e.dataTransfer.files); }}>
        <Upload className="size-8 text-teal" aria-hidden />
        <span className="font-semibold text-navy">{m.quote.attachments.dropHere}</span>
        <span className="text-sm text-muted">{hint ?? fmt(m.quote.attachments.hint, { mb: 20 })}</span>
        <input id={inputId} type="file" multiple className="sr-only" accept=".pdf,.xlsx,.xls,.jpg,.jpeg,.png,.webp" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
      </label>
      {problems.length > 0 ? <Alert tone="danger" role="alert"><ul className="list-disc ps-5">{problems.map((p) => <li key={p}>{p}</li>)}</ul></Alert> : null}
      {attachments.length > 0 ? (
        <ul className="divide-y divide-line rounded-lg border border-line" aria-live="polite">
          {attachments.map((a) => (
            <li key={a.localId} className="flex items-center gap-3 p-3">
              {/\.(png|jpe?g|webp)$/i.test(a.name) ? <ImageIcon className="size-5 shrink-0 text-teal" aria-hidden /> : <FileText className="size-5 shrink-0 text-teal" aria-hidden />}
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-navy" dir="auto">{a.name}</p>
                <p className={cn("text-sm", a.status === "error" ? "text-danger" : "text-muted")}>
                  {formatFileSize(a.size, locale)} · {m.quote.attachments.purposes[a.purpose]} ·{" "}
                  {a.status === "uploading" ? `${m.quote.attachments.uploading} ${a.progress}%` : a.status === "done" ? m.quote.attachments.uploaded : a.error ?? m.quote.attachments.failed}
                </p>
                {a.status === "uploading" ? <div className="mt-1 h-1.5 overflow-hidden rounded bg-mint-deep" role="progressbar" aria-valuenow={a.progress} aria-valuemin={0} aria-valuemax={100} aria-label={a.name}><div className="h-full bg-teal transition-[width]" style={{ width: `${a.progress}%` }} /></div> : null}
              </div>
              {a.status === "uploading" ? <Loader2 className="size-5 animate-spin text-teal" aria-hidden /> : null}
              {a.status === "error" && files.current.get(a.localId) ? (
                <Button variant="outline" size="sm" onClick={() => { const f = files.current.get(a.localId); const mime = MIME_BY_EXT[extensionOf(a.name)]; if (f && mime) void run(a.localId, f, mime, a.purpose); }}>
                  <RotateCw className="size-4" aria-hidden />{m.quote.attachments.retryUpload}
                </Button>
              ) : null}
              <Button variant="ghost" size="icon" aria-label={fmt(m.quote.attachments.removeFile, { name: a.name })} onClick={() => { files.current.delete(a.localId); onChange(getLatest().filter((x) => x.localId !== a.localId)); }}>
                <Trash2 className="size-5" aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
