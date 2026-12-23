"use client";
import { use } from "react";
import { catalogueAdminCreateFurniture, catalogueAdminDeleteFurniture, catalogueAdminGetFurniture, catalogueAdminUpdateFurniture } from "@albayan/api-client/fetch";
import { Alert, Skeleton } from "@albayan/ui";
import { STATUS_OPTIONS, seoFields, slugField } from "@/lib/fields";
import { ResourceForm, useRecord, type FieldDef } from "@/lib/resource";
import { describeError } from "@/lib/ui-helpers";
import { useCan } from "@/lib/session";

const KINDS = ["LABORATORY", "EDUCATION", "OFFICE", "KITCHEN", "HOME", "INTERIOR_DOORS", "PARTITIONS"].map((k) => ({ value: k, label: k.replaceAll("_", " ").toLowerCase() }));

const FIELDS: FieldDef[] = [
  { name: "nameEn", label: "Name (English)", required: true, tab: "en" },
  { name: "summaryEn", label: "Summary (English)", type: "textarea", tab: "en" },
  { name: "contentEn", label: "Page content (JSON)", type: "json", rows: 18, tab: "en", hint: 'Shape: { "cta": "...", "sections": [{ "title": "...", "body": "...", "example": false }], "enquiryPrompt": "...", "exampleEnquiry": "...", "process": ["..."] }' },
  { name: "nameAr", label: "Name (Arabic)", tab: "ar" },
  { name: "summaryAr", label: "Summary (Arabic)", type: "textarea", tab: "ar" },
  { name: "contentAr", label: "Page content (JSON)", type: "json", rows: 18, tab: "ar" },
  slugField(),
  { name: "kind", label: "Type", type: "select", required: true, options: KINDS, readOnlyOnEdit: false },
  { name: "status", label: "Publishing status", type: "select", required: true, options: STATUS_OPTIONS },
  { name: "sortOrder", label: "Sort order", type: "number" },
  { name: "imageMediaId", label: "Image media id" },
  ...seoFields,
];

export default function FurnitureEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const canWrite = useCan("categories.manage");
  const rec = useRecord("furniture", id, (i) => catalogueAdminGetFurniture(i));
  if (id !== "new" && rec.isPending) return <Skeleton className="h-96" />;
  if (rec.isError) return <Alert tone="danger" role="alert">{describeError(rec.error)}</Alert>;
  return (
    <ResourceForm name="furniture" title="Furniture page" listPath="/furniture" fields={FIELDS} record={id === "new" ? null : (rec.data as never)} canWrite={canWrite} canDelete={canWrite}
      defaults={{ status: "DRAFT", sortOrder: 0, kind: "LABORATORY", contentEn: {}, contentAr: {} }}
      onCreate={(p) => catalogueAdminCreateFurniture(p as never) as never} onUpdate={(i, p) => catalogueAdminUpdateFurniture(i, p as never) as never} onDelete={(i) => catalogueAdminDeleteFurniture(i)} />
  );
}
