"use client";
import Link from "next/link";
import { use, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, FileText, MessageCircle } from "lucide-react";
import { rfqAttachmentUrl, rfqGet, rfqUpdateStatus } from "@albayan/api-client/fetch";
import { whatsappLink } from "@albayan/validation";
import { formatDateTime, formatFileSize } from "@albayan/i18n";
import { Alert, Button, Skeleton, Select, Textarea, Table, Td, Th, Checkbox } from "@albayan/ui";
import { useCan, useSession } from "@/lib/session";
import { ConflictBanner, PageTitle, StatusBadge, describeError, isConflict, notify } from "@/lib/ui-helpers";

/** Mirrors the server policy for UX only; the API enforces it and rejects anything else with 422. */
const NEXT: Record<string, string[]> = {
  SUBMITTED: ["UNDER_REVIEW", "CANCELLED"],
  UNDER_REVIEW: ["NEEDS_INFORMATION", "QUOTATION_PREPARED", "CLOSED_LOST", "CANCELLED"],
  NEEDS_INFORMATION: ["UNDER_REVIEW", "CLOSED_LOST", "CANCELLED"],
  QUOTATION_PREPARED: ["CONTACTED", "NEEDS_INFORMATION", "CLOSED_LOST", "CANCELLED"],
  CONTACTED: ["CLOSED_WON", "CLOSED_LOST", "QUOTATION_PREPARED"],
  CLOSED_WON: [], CLOSED_LOST: [], CANCELLED: [],
};
const ALL = Object.keys(NEXT);
const label = (s: string) => s.replaceAll("_", " ").toLowerCase();

export default function RfqDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const qc = useQueryClient();
  const canUpdate = useCan("rfqs.update");
  const canOverride = useCan("rfqs.override_status");
  const { user } = useSession();
  const q = useQuery({ queryKey: ["admin", "rfqs", "one", id], queryFn: () => rfqGet(id) });
  const [next, setNext] = useState("");
  const [note, setNote] = useState("");
  const [override, setOverride] = useState(false);
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);

  if (q.isPending) return <div role="status" aria-label="Loading"><Skeleton className="mb-3 h-8 w-72" /><Skeleton className="h-96" /></div>;
  if (q.isError) return <Alert tone="danger" role="alert">{describeError(q.error)}</Alert>;
  const r = q.data;
  const allowed = override ? ALL.filter((s) => s !== r.status) : NEXT[r.status] ?? [];

  async function change() {
    setBusy(true); setConflict(false);
    try {
      // `version` is what this admin is looking at: a concurrent change makes the API answer 409 instead of overwriting.
      await rfqUpdateStatus(id, { status: next as never, version: r.version, override, ...(note ? { note } : {}) });
      notify.ok(`Status changed to ${label(next)}`);
      setNext(""); setNote(""); setOverride(false);
      await qc.invalidateQueries({ queryKey: ["admin", "rfqs"] });
    } catch (e) {
      if (isConflict(e)) setConflict(true); else notify.fail(e);
    } finally { setBusy(false); }
  }

  async function open(attachmentId: string) {
    setDownloading(attachmentId);
    try {
      // A short-lived signed URL is minted on demand (and the access is audit-logged); it is never stored.
      const { url } = await rfqAttachmentUrl(id, attachmentId);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (e) { notify.fail(e); } finally { setDownloading(null); }
  }

  const starter = `Hello ${r.contactName}, this is Albayan regarding your quotation request ${r.referenceNumber}.`;
  return (
    <div className="space-y-6">
      <PageTitle title={r.referenceNumber}><Link href="/rfqs" className="inline-flex h-11 items-center rounded-md border border-navy/30 px-5 font-semibold text-navy hover:bg-mint">Back to list</Link></PageTitle>
      {conflict ? <ConflictBanner onReload={() => { setConflict(false); void qc.invalidateQueries({ queryKey: ["admin", "rfqs"] }); }} /> : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <section aria-labelledby="cust" className="space-y-1 rounded-lg border border-line bg-white p-5 lg:col-span-1">
          <h2 id="cust" className="mb-2 text-lg font-bold text-navy">Customer</h2>
          <p className="font-semibold">{r.contactName}</p>
          {r.company ? <p>{r.company}{r.department ? ` · ${r.department}` : ""}</p> : null}
          <p>{r.city}</p>
          {r.phone ? <p><a className="text-teal underline" href={`tel:${r.phone}`} dir="ltr">{r.phone}</a> · <a className="inline-flex items-center gap-1 text-teal underline" href={whatsappLink(r.phone, starter)} target="_blank" rel="noopener noreferrer"><MessageCircle className="size-4" aria-hidden />WhatsApp</a></p> : null}
          {r.email ? <p><a className="break-all text-teal underline" href={`mailto:${r.email}?subject=${encodeURIComponent(`Quotation request ${r.referenceNumber}`)}`} dir="ltr">{r.email}</a></p> : null}
          <p className="pt-2 text-sm text-muted">Prefers {r.preferredLanguage === "ar" ? "Arabic" : r.preferredLanguage === "en" ? "English" : "—"} · site language {r.sourceLocale}</p>
          {r.preferredDeliveryDate ? <p className="text-sm text-muted">Preferred delivery: {r.preferredDeliveryDate}</p> : null}
        </section>

        <section aria-labelledby="status" className="space-y-3 rounded-lg border border-line bg-white p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="status" className="text-lg font-bold text-navy">Status</h2><StatusBadge status={r.status} /></div>
          <p className="text-sm text-muted">Received {formatDateTime(r.submittedAt, "en")} (Riyadh) · {r.type.replaceAll("_", " ").toLowerCase()} · record version {r.version}</p>
          {canUpdate ? (
            <div className="grid gap-3 md:grid-cols-2">
              <label className="block text-sm font-semibold text-navy">Move to
                <Select value={next} onChange={(e) => setNext(e.target.value)} className="mt-1 font-normal" disabled={allowed.length === 0}>
                  <option value="">{allowed.length ? "Choose next status" : "No further steps (closed)"}</option>{allowed.map((s) => <option key={s} value={s}>{label(s)}</option>)}</Select></label>
              <label className="block text-sm font-semibold text-navy md:col-span-2">Note (optional, internal)<Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} className="mt-1 font-normal" maxLength={2000} /></label>
              {canOverride ? <label className="flex items-center gap-2 text-sm md:col-span-2"><Checkbox checked={override} onChange={(e) => { setOverride(e.target.checked); setNext(""); }} /> Override the normal workflow (audited)</label> : null}
              <div className="md:col-span-2"><Button disabled={!next} loading={busy} onClick={() => void change()}>Update status</Button></div>
            </div>
          ) : <Alert tone="info">You can view this request but not change its status.</Alert>}
        </section>
      </div>

      {r.project ? (
        <section aria-labelledby="proj" className="rounded-lg border border-line bg-white p-5">
          <h2 id="proj" className="mb-3 text-lg font-bold text-navy">Furniture / project requirements</h2>
          <dl className="grid gap-x-8 gap-y-2 sm:grid-cols-[auto_1fr]">
            {([["Room / project", r.project.roomType], ["Seats / students", r.project.seatCount], ["Quantities", r.project.quantitiesText], ["Dimensions", r.project.dimensions ? `${r.project.dimensions} ${r.project.dimensionUnit ?? ""}` : null], ["Materials", r.project.materials], ["Site", r.project.siteLocation], ["Installation", r.project.installationNeeded]] as const).filter(([, v]) => v).map(([k, v]) => (<div key={k} className="contents"><dt className="font-semibold text-navy">{k}</dt><dd>{String(v)}</dd></div>))}
          </dl>
        </section>
      ) : null}

      {r.service ? (
        <section aria-labelledby="svc" className="rounded-lg border border-line bg-white p-5">
          <h2 id="svc" className="mb-3 text-lg font-bold text-navy">Equipment service</h2>
          <dl className="grid gap-x-8 gap-y-2 sm:grid-cols-[auto_1fr]">
            {([["Equipment", r.service.equipmentType], ["Manufacturer", r.service.manufacturer], ["Model", r.service.model], ["Location", r.service.siteLocation], ["Issue", r.service.issue]] as const).filter(([, v]) => v).map(([k, v]) => (<div key={k} className="contents"><dt className="font-semibold text-navy">{k}</dt><dd className="whitespace-pre-line">{String(v)}</dd></div>))}
          </dl>
          <p className="mt-3 text-sm text-muted">Service availability must be confirmed manually for this model.</p>
        </section>
      ) : null}

      {r.items.length > 0 ? (
        <section aria-labelledby="items">
          <h2 id="items" className="mb-3 text-lg font-bold text-navy">Requested items ({r.items.length})</h2>
          <Table aria-label="Requested items">
            <thead><tr><Th>#</Th><Th>Item</Th><Th>Code</Th><Th>Brand</Th><Th>Quantity</Th><Th>Specification / option</Th><Th>Source</Th></tr></thead>
            <tbody>
              {r.items.map((i) => {
                const v = i.variantSnapshot as Record<string, string | null> | null;
                return (
                  <tr key={i.id}>
                    <Td>{i.lineNo}</Td><Td className="font-semibold">{i.productNameSnapshot}</Td><Td><span className="font-mono text-xs" dir="ltr">{i.productCodeSnapshot ?? "—"}</span></Td><Td>{i.brandSnapshot ?? "—"}</Td>
                    <Td><span dir="ltr">{i.quantity.replace(/\.?0+$/, "")}</span> {i.unit} <span className="text-xs text-muted">({i.quantityBasis.toLowerCase()})</span></Td>
                    <Td>{[v?.labelEn, v?.packSize, v?.sterility, v?.material, i.specificationText].filter(Boolean).join(" · ") || "—"}{i.notes ? <span className="block text-xs text-muted">Note: {i.notes}</span> : null}</Td>
                    <Td>{i.isManual ? <span className="rounded bg-warning-soft px-2 py-0.5 text-xs font-semibold text-warning">typed by customer</span> : <span className="text-xs text-muted">catalogue snapshot</span>}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </section>
      ) : null}

      <section aria-labelledby="att" className="rounded-lg border border-line bg-white p-5">
        <h2 id="att" className="mb-3 text-lg font-bold text-navy">Attachments ({r.attachments.length})</h2>
        {r.attachments.length === 0 ? <p className="text-muted">No files were attached.</p> : (
          <ul className="divide-y divide-line">
            {r.attachments.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                <span className="flex items-center gap-2"><FileText className="size-5 text-teal" aria-hidden /><span className="font-medium" dir="auto">{a.filename}</span><span className="text-sm text-muted">{formatFileSize(a.sizeBytes, "en")} · {a.purpose.replaceAll("_", " ").toLowerCase()}</span></span>
                <Button size="sm" variant="outline" loading={downloading === a.id} onClick={() => void open(a.id)}><Download className="size-4" aria-hidden />Open securely</Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {r.notes ? <section aria-labelledby="notes" className="rounded-lg border border-line bg-white p-5"><h2 id="notes" className="mb-2 text-lg font-bold text-navy">Customer notes</h2><p className="whitespace-pre-line">{r.notes}</p></section> : null}

      <section aria-labelledby="hist" className="rounded-lg border border-line bg-white p-5">
        <h2 id="hist" className="mb-3 text-lg font-bold text-navy">History</h2>
        <ol className="space-y-2">
          {r.history.map((h) => (
            <li key={h.id} className="flex flex-wrap items-center gap-2 text-sm">
              <time className="text-muted" dateTime={h.createdAt}>{formatDateTime(h.createdAt, "en")}</time>
              {h.previousStatus ? <><StatusBadge status={h.previousStatus} /><span aria-hidden>→</span></> : null}<StatusBadge status={h.nextStatus} />
              {h.changedBy ? <span className="text-muted">{h.changedBy === user?.id ? "by you" : "by staff"}</span> : <span className="text-muted">by customer</span>}
              {h.note ? <span>— {h.note}</span> : null}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
