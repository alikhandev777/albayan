"use client";
import { use, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { catalogueAdminCreateProject, catalogueAdminDeleteProject, catalogueAdminGetProject, catalogueAdminListFurniture, catalogueAdminSetProjectMedia, catalogueAdminUpdateProject } from "@albayan/api-client/fetch";
import { Alert, Button, Select, Skeleton } from "@albayan/ui";
import { MediaPicker } from "@/components/media";
import { STATUS_OPTIONS, VERIFY_OPTIONS, seoFields, slugField } from "@/lib/fields";
import { ResourceForm, useRecord, type FieldDef } from "@/lib/resource";
import { useCan } from "@/lib/session";
import { describeError, notify } from "@/lib/ui-helpers";

type Project = Awaited<ReturnType<typeof catalogueAdminGetProject>>;

export default function ProjectEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const canWrite = useCan("projects.manage");
  const rec = useRecord("projects", id, (i) => catalogueAdminGetProject(i));
  const cats = useQuery({ queryKey: ["admin", "furniture", "options"], queryFn: () => catalogueAdminListFurniture({ page: 1, pageSize: 100 } as never) });
  if ((id !== "new" && rec.isPending) || cats.isPending) return <Skeleton className="h-96" />;
  if (rec.isError || cats.isError) return <Alert tone="danger" role="alert">{describeError(rec.error ?? cats.error)}</Alert>;
  const fields: FieldDef[] = [
    { name: "titleEn", label: "Title (English)", required: true, tab: "en" },
    { name: "requirementSummaryEn", label: "Customer requirement (English)", type: "textarea", tab: "en" },
    { name: "scopeEn", label: "Agreed scope (English)", type: "textarea", tab: "en" },
    { name: "materialsEn", label: "Materials (English)", type: "textarea", rows: 3, tab: "en" },
    { name: "titleAr", label: "Title (Arabic)", tab: "ar" },
    { name: "requirementSummaryAr", label: "Customer requirement (Arabic)", type: "textarea", tab: "ar" },
    { name: "scopeAr", label: "Agreed scope (Arabic)", type: "textarea", tab: "ar" },
    { name: "materialsAr", label: "Materials (Arabic)", type: "textarea", rows: 3, tab: "ar" },
    { ...slugField(), required: false },
    { name: "furnitureCategoryId", label: "Furniture category", type: "select", options: cats.data!.items.map((c) => ({ value: c.id, label: c.nameEn })) },
    { name: "city", label: "City" },
    { name: "roomType", label: "Room type" },
    { name: "kind", label: "Concept or completed?", type: "select", required: true, options: [{ value: "CONCEPT", label: "Concept / proposed design" }, { value: "COMPLETED", label: "Completed project" }], hint: "Concept designs are always labelled as such on the public site." },
    { name: "completedOn", label: "Completion date", type: "date" },
    { name: "status", label: "Publishing status", type: "select", required: true, options: STATUS_OPTIONS },
    { name: "publicationPermission", label: "Permission to publish", type: "select", required: true, options: VERIFY_OPTIONS, hint: "Real customer work can only be published once permission is Verified." },
    ...seoFields,
    { name: "internalNotes", label: "Internal notes (never public)", type: "textarea", rows: 4, tab: "internal" },
  ];
  return (
    <ResourceForm name="projects" title="Project" listPath="/projects" fields={fields} record={id === "new" ? null : (rec.data as never)} canWrite={canWrite} canDelete={canWrite}
      defaults={{ status: "DRAFT", kind: "CONCEPT", publicationPermission: "PENDING" }}
      onCreate={(p, key) => catalogueAdminCreateProject(p as never, { headers: { "Idempotency-Key": key } }) as never}
      onUpdate={(i, p) => catalogueAdminUpdateProject(i, p as never) as never} onDelete={(i) => catalogueAdminDeleteProject(i)}
      extra={() => <ProjectMedia project={rec.data as Project} canWrite={canWrite} />} />
  );
}

const ROLES = ["FINISHED", "DRAWING", "DETAIL", "BEFORE"] as const;

function ProjectMedia({ project, canWrite }: { project: Project; canWrite: boolean }) {
  const qc = useQueryClient();
  const [items, setItems] = useState(project.media.map((m) => ({ ...m })));
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      await catalogueAdminSetProjectMedia(project.id, { version: project.version, items: items.map((m, i) => ({ mediaId: m.id, role: m.role as (typeof ROLES)[number], sortOrder: i })) });
      notify.ok("Project images saved");
      await qc.invalidateQueries({ queryKey: ["admin", "projects"] });
    } catch (e) { notify.fail(e); } finally { setBusy(false); }
  }
  return (
    <section aria-labelledby="pm" className="rounded-lg border border-line bg-white p-6">
      <div className="mb-3 flex items-center justify-between"><h2 id="pm" className="text-lg font-bold text-navy">Images &amp; drawings</h2>
        {canWrite ? <MediaPicker label="Add image" onPick={(m) => !items.some((i) => i.id === m.id) && setItems([...items, { id: m.id, filename: m.filename, url: m.url, altEn: null, altAr: null, role: "FINISHED", sortOrder: items.length }])} /> : null}</div>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {items.map((m) => (
          <li key={m.id} className="rounded-md border border-line p-2">
            {}
            {m.url ? <img src={m.url} alt={m.altEn ?? m.filename} className="aspect-square w-full bg-mint object-contain" /> : null}
            <Select aria-label={`Role of ${m.filename}`} value={m.role} onChange={(e) => setItems(items.map((x) => (x.id === m.id ? { ...x, role: e.target.value } : x)))} className="mt-2 h-9 text-sm">{ROLES.map((r) => <option key={r} value={r}>{r.toLowerCase()}</option>)}</Select>
            <Button size="sm" variant="ghost" onClick={() => setItems(items.filter((x) => x.id !== m.id))}>Remove</Button>
          </li>
        ))}
      </ul>
      {canWrite ? <Button className="mt-4" loading={busy} onClick={() => void save()}>Save images</Button> : null}
    </section>
  );
}
