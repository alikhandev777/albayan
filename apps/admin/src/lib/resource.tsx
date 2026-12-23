"use client";
import Link from "next/link";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Plus, Search } from "lucide-react";
import { Alert, Button, Checkbox, EmptyState, FormField, Input, Pagination, Select, Skeleton, Table, Td, Th, Tabs, TabsContent, TabsList, TabsTrigger, Textarea } from "@albayan/ui";
import { ApiError } from "@albayan/api-client";
import { ConflictBanner, PageTitle, StatusBadge, describeError, isConflict, notify, useUnsavedWarning } from "./ui-helpers";

// ============================================================ list page

export type Column<T> = { header: string; cell: (row: T) => ReactNode; className?: string };
type Page<T> = { items: T[]; page: number; pageSize: number; total: number; totalPages: number };

export function ResourceList<T extends { id: string }>({
  name, title, basePath, columns, fetchPage, statuses = ["DRAFT", "PUBLISHED", "ARCHIVED"], canCreate, createLabel = "New", extraFilters,
}: {
  name: string; title: string; basePath: string; columns: Column<T>[]; canCreate: boolean; createLabel?: string; statuses?: string[] | null;
  fetchPage: (p: { page: number; pageSize: number; q?: string; status?: string; [k: string]: unknown }) => Promise<Page<T>>;
  extraFilters?: Array<{ key: string; label: string; options: Array<{ value: string; label: string }> }>;
}) {
  const sp = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const page = Math.max(1, Number(sp.get("page") ?? 1) || 1);
  const q = sp.get("q") ?? "";
  const status = sp.get("status") ?? "";
  const extra = Object.fromEntries((extraFilters ?? []).map((f) => [f.key, sp.get(f.key) ?? ""]));
  const [draft, setDraft] = useState(q);

  const params = { page, pageSize: 25, ...(q ? { q } : {}), ...(status ? { status } : {}), ...Object.fromEntries(Object.entries(extra).filter(([, v]) => v)) };
  const query = useQuery({ queryKey: ["admin", name, params], queryFn: () => fetchPage(params), placeholderData: (prev) => prev });

  const go = (patch: Record<string, string | number | undefined>) => {
    const u = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined || v === "") u.delete(k);
      else u.set(k, String(v));
    }
    router.push(`${path}?${u.toString()}`);
  };

  return (
    <div className="flex min-h-[calc(100dvh-8.5rem)] flex-col">
      <PageTitle title={title}>{canCreate ? <Link href={`${basePath}/new`} className="inline-flex h-11 items-center gap-2 rounded-md bg-teal px-5 font-semibold text-white hover:bg-teal-dark"><Plus className="size-4" aria-hidden />{createLabel}</Link> : null}</PageTitle>
      <form role="search" className="mb-4 flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); go({ q: draft, page: 1 }); }}>
        <div className="min-w-64 flex-1">
          <label htmlFor="q" className="sr-only">Search {title}</label>
          <div className="relative"><Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden /><Input id="q" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Search…" className="ps-9" /></div>
        </div>
        {statuses ? (
          <div><label htmlFor="status" className="sr-only">Status</label>
            <Select id="status" value={status} onChange={(e) => go({ status: e.target.value, page: 1 })}><option value="">All statuses</option>{statuses.map((s) => <option key={s} value={s}>{s.toLowerCase()}</option>)}</Select></div>
        ) : null}
        {extraFilters?.map((f) => (
          <div key={f.key}><label htmlFor={`f-${f.key}`} className="sr-only">{f.label}</label>
            <Select id={`f-${f.key}`} value={extra[f.key] ?? ""} onChange={(e) => go({ [f.key]: e.target.value, page: 1 })}><option value="">{f.label}</option>{f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select></div>
        ))}
        <Button type="submit" variant="navy">Search</Button>
      </form>
      {query.isError ? <Alert tone="danger" role="alert">{describeError(query.error)} <Button size="sm" variant="outline" onClick={() => void query.refetch()}>Retry</Button></Alert> : null}
      {query.isPending ? <div className="space-y-2" role="status" aria-label="Loading"><Skeleton className="h-10" /><Skeleton className="h-10" /><Skeleton className="h-10" /></div> : null}
      {query.data && query.data.items.length === 0 ? <EmptyState title="Nothing here yet">{q || status ? "No results match these filters." : `Create the first ${title.toLowerCase()} record to get started.`}</EmptyState> : null}
      {query.data && query.data.items.length > 0 ? (
        <>
          <div className={`${query.data.totalPages > 1 ? "min-h-[68.5rem]" : ""} ${query.isFetching ? "opacity-60" : ""} transition-opacity`} aria-busy={query.isFetching}>
          <Table aria-label={title}>
            <thead><tr>{columns.map((c) => <Th key={c.header}>{c.header}</Th>)}</tr></thead>
            <tbody>{query.data.items.map((row) => <tr key={row.id} className="hover:bg-surface-alt">{columns.map((c) => <Td key={c.header} className={c.className}>{c.cell(row)}</Td>)}</tr>)}</tbody>
          </Table>
          </div>
          <div className="mt-auto flex items-center justify-between border-t border-line pt-4 text-sm text-muted">
            <span>{query.data.total} records</span>
            <Pagination page={query.data.page} totalPages={query.data.totalPages} hrefFor={(p) => `${path}?${new URLSearchParams({ ...Object.fromEntries(sp.entries()), page: String(p) }).toString()}`}
              labels={{ nav: "Pagination", previous: "Previous", next: "Next", page: "Page {n}" }} LinkComponent={Link} />
          </div>
        </>
      ) : null}
    </div>
  );
}

export const nameLink = (basePath: string, id: string, label: string) => <Link href={`${basePath}/${id}`} className="font-semibold text-teal hover:underline">{label}</Link>;
export { StatusBadge };

// ============================================================ editor

export type FieldDef = {
  name: string; label: string; type?: "text" | "textarea" | "number" | "select" | "multiselect" | "checkbox" | "date" | "json"; tab?: "en" | "ar" | "details" | "seo" | "internal";
  options?: Array<{ value: string; label: string }>; hint?: string; required?: boolean; placeholder?: string; readOnlyOnEdit?: boolean; rows?: number;
};

const TAB_LABEL = { en: "English", ar: "العربية", details: "Details", seo: "SEO", internal: "Internal" } as const;
type Rec = Record<string, unknown>;

const toForm = (f: FieldDef, v: unknown): unknown => {
  if (f.type === "checkbox") return Boolean(v);
  if (f.type === "json") return JSON.stringify(v ?? {}, null, 2);
  if (f.type === "multiselect") return Array.isArray(v) ? v.map(String) : [];
  return v === null || v === undefined ? "" : String(v);
};

function toPayload(f: FieldDef, v: unknown): { ok: true; value: unknown } | { ok: false; error: string } {
  if (f.type === "checkbox") return { ok: true, value: Boolean(v) };
  if (f.type === "number") return v === "" ? { ok: true, value: null } : { ok: true, value: Number(v) };
  if (f.type === "multiselect") return { ok: true, value: Array.isArray(v) ? v : [] };
  if (f.type === "json") {
    try { return { ok: true, value: JSON.parse(String(v || "{}")) }; } catch { return { ok: false, error: "Not valid JSON." }; }
  }
  return { ok: true, value: v === "" ? null : v };
}

export function ResourceForm({
  name, title, fields, record, onCreate, onUpdate, onDelete, listPath, extra, canWrite, canDelete, defaults,
}: {
  name: string; title: string; fields: FieldDef[]; record: Rec | null; listPath: string; canWrite: boolean; canDelete?: boolean; defaults?: Rec;
  onCreate: (payload: Rec, idempotencyKey: string) => Promise<Rec>;
  onUpdate: (id: string, payload: Rec & { version: number }) => Promise<Rec>;
  onDelete?: (id: string) => Promise<void>;
  extra?: (saved: Rec) => ReactNode;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const isNew = record === null;
  const initial = useMemo(() => Object.fromEntries(fields.map((f) => [f.name, toForm(f, (record ?? defaults ?? {})[f.name])])), [fields, record, defaults]);
  const { register, handleSubmit, reset, setError, formState: { errors, dirtyFields, isDirty, isSubmitting } } = useForm<Rec>({ defaultValues: initial });
  const [conflict, setConflict] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const idemKey = useRef(crypto.randomUUID());
  useUnsavedWarning(isDirty && !isSubmitting);

  const tabs = (["en", "ar", "details", "seo", "internal"] as const).filter((t) => fields.some((f) => (f.tab ?? "details") === t));

  const [tab, setTab] = useState<string>(tabs[0] ?? "details");
  const tabOf = (name: string) => fields.find((f) => f.name === name)?.tab ?? "details";
  const showFirstError = (errs: Record<string, unknown>) => {
    const first = fields.find((f) => errs[f.name]);
    if (first) setTab(tabOf(first.name));
  };

  const submit = handleSubmit(async (values) => {
    setConflict(false); setSaveError(null);
    const names = isNew ? fields.map((f) => f.name) : fields.filter((f) => (dirtyFields as Rec)[f.name]).map((f) => f.name);
    const payload: Rec = {};
    for (const n of names) {
      const f = fields.find((x) => x.name === n)!;
      const r = toPayload(f, values[n]);
      if (!r.ok) { setError(n, { message: r.error }); return; }
      // On create, blank optional fields are simply omitted; on update a blank means "clear".
      if (isNew && (r.value === null || r.value === "" || (Array.isArray(r.value) && r.value.length === 0))) continue;
      payload[n] = r.value;
    }
    try {
      const saved = isNew ? await onCreate(payload, idemKey.current) : await onUpdate(String(record.id), { ...payload, version: Number(record.version) });
      notify.ok(isNew ? "Created" : "Saved");
      await qc.invalidateQueries({ queryKey: ["admin", name] });
      if (isNew) router.replace(`${listPath}/${String(saved.id)}`);
      else { reset(Object.fromEntries(fields.map((f) => [f.name, toForm(f, saved[f.name])]))); await qc.invalidateQueries({ queryKey: ["admin", name, "one", String(record.id)] }); }
    } catch (e) {
      if (isConflict(e)) setConflict(true);
      else if (e instanceof ApiError && e.code === "VALIDATION_FAILED" && e.issues.some((i) => fields.some((f) => f.name === i.path))) {
        // Put each server message under its own field and open the tab that holds the first one.
        for (const i of e.issues) if (fields.some((f) => f.name === i.path)) setError(i.path, { message: i.message.replace(/^Invalid input: expected string, received undefined$/, "This field is required.") });
        const first = e.issues.find((i) => fields.some((f) => f.name === i.path));
        if (first) setTab(tabOf(first.path));
      } else { setSaveError(describeError(e)); notify.fail(e); }
    }
  }, (errs) => showFirstError(errs as Record<string, unknown>));

  const renderField = (f: FieldDef) => {
    const err = (errors[f.name]?.message as string | undefined);
    const disabled = !canWrite || (!isNew && f.readOnlyOnEdit);
    const rules = f.required && f.type !== "checkbox" ? { required: "This field is required.", validate: (v: unknown) => (typeof v === "string" ? v.trim() !== "" || "This field is required." : true) } : {};
    return (
      <FormField key={f.name} id={`f-${f.name}`} label={f.label} error={err} required={f.required} requiredLabel="required" className={f.type === "textarea" || f.type === "json" || f.type === "multiselect" ? "md:col-span-2" : ""}>
        {(a) => {
          const lang = f.tab === "ar" ? { dir: "rtl" as const, lang: "ar" } : {};
          if (f.type === "textarea") return <Textarea {...a} {...lang} rows={f.rows ?? 4} disabled={disabled} placeholder={f.placeholder} {...register(f.name, rules)} />;
          if (f.type === "json") return <Textarea {...a} dir="ltr" rows={f.rows ?? 10} className="font-mono text-sm" disabled={disabled} {...register(f.name, rules)} />;
          if (f.type === "select") return <Select {...a} disabled={disabled} {...register(f.name, rules)}>{!f.required ? <option value="">—</option> : null}{f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select>;
          if (f.type === "multiselect") return <select {...a} multiple size={Math.min(8, Math.max(4, f.options?.length ?? 4))} disabled={disabled} className="block w-full rounded-md border border-navy/30 bg-white p-2 text-base" {...register(f.name, rules)}>{f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>;
          if (f.type === "checkbox") return <Checkbox {...a} disabled={disabled} {...register(f.name, rules)} />;
          return <Input {...a} {...lang} type={f.type === "number" ? "number" : f.type === "date" ? "date" : "text"} disabled={disabled} placeholder={f.placeholder} {...register(f.name, rules)} />;
        }}
      </FormField>
    );
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <PageTitle title={isNew ? `New ${title.toLowerCase()}` : title}>
        <Link href={listPath} className="inline-flex h-11 items-center rounded-md border border-navy/30 px-5 font-semibold text-navy hover:bg-mint">Back to list</Link>
        {canWrite ? <Button type="submit" loading={isSubmitting} disabled={!isDirty && !isNew}>{isNew ? "Create" : "Save changes"}</Button> : null}
      </PageTitle>
      {conflict ? <ConflictBanner onReload={() => { void qc.invalidateQueries({ queryKey: ["admin", name] }).then(() => router.refresh()); window.location.reload(); }} /> : null}
      {saveError ? <Alert tone="danger" role="alert">{saveError}</Alert> : null}
      {record ? <p className="text-sm text-muted">Version {String(record.version)} · last updated {record.updatedAt ? new Date(String(record.updatedAt)).toLocaleString("en-GB", { timeZone: "Asia/Riyadh" }) : "—"} (Riyadh)</p> : null}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>{tabs.map((t) => <TabsTrigger key={t} value={t} lang={t === "ar" ? "ar" : undefined}>{TAB_LABEL[t]}</TabsTrigger>)}</TabsList>
        {tabs.map((t) => (
          <TabsContent key={t} value={t} forceMount hidden={undefined} className="data-[state=inactive]:hidden">
            <div className="grid gap-5 rounded-lg border border-line bg-white p-6 md:grid-cols-2">{fields.filter((f) => (f.tab ?? "details") === t).map(renderField)}</div>
          </TabsContent>
        ))}
      </Tabs>
      {record && extra ? extra(record) : null}
      {record && onDelete && canDelete ? (
        <div className="rounded-lg border border-danger/30 bg-danger-soft/40 p-5">
          <h2 className="font-semibold text-danger">Delete</h2>
          <p className="mb-3 text-sm text-muted">Only possible when nothing references this record. Prefer archiving to keep history.</p>
          <Button variant="danger" onClick={async () => { if (!confirm(`Delete this ${title.toLowerCase()} permanently?`)) return; try { await onDelete(String(record.id)); notify.ok("Deleted"); router.replace(listPath); } catch (e) { notify.fail(e); } }}>Delete permanently</Button>
        </div>
      ) : null}
    </form>
  );
}

/** Loads one record for an edit page; "new" renders the blank create form. */
export function useRecord<T>(name: string, id: string, fetcher: (id: string) => Promise<T>) {
  return useQuery({ queryKey: ["admin", name, "one", id], queryFn: () => fetcher(id), enabled: id !== "new" });
}
