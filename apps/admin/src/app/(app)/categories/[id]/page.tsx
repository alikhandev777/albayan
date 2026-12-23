"use client";
import { use } from "react";
import { useQuery } from "@tanstack/react-query";
import { catalogueAdminCreateCategory, catalogueAdminDeleteCategory, catalogueAdminGetCategory, catalogueAdminListCategories, catalogueAdminUpdateCategory } from "@albayan/api-client/fetch";
import { Alert, Skeleton } from "@albayan/ui";
import { STATUS_OPTIONS, seoFields, slugField } from "@/lib/fields";
import { ResourceForm, useRecord, type FieldDef } from "@/lib/resource";
import { describeError } from "@/lib/ui-helpers";
import { useCan } from "@/lib/session";

export default function CategoryEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const canWrite = useCan("categories.manage");
  const rec = useRecord("categories", id, (i) => catalogueAdminGetCategory(i));
  const all = useQuery({ queryKey: ["admin", "categories", "options"], queryFn: () => catalogueAdminListCategories({ page: 1, pageSize: 100 } as never) });
  if ((id !== "new" && rec.isPending) || all.isPending) return <Skeleton className="h-96" />;
  if (rec.isError || all.isError) return <Alert tone="danger" role="alert">{describeError(rec.error ?? all.error)}</Alert>;
  const fields: FieldDef[] = [
    { name: "nameEn", label: "Name (English)", required: true, tab: "en" },
    { name: "descriptionEn", label: "Description (English)", type: "textarea", tab: "en" },
    { name: "nameAr", label: "Name (Arabic)", tab: "ar" },
    { name: "descriptionAr", label: "Description (Arabic)", type: "textarea", tab: "ar" },
    slugField(),
    { name: "parentId", label: "Parent category", type: "select", options: all.data.items.filter((c) => c.id !== id).map((c) => ({ value: c.id, label: c.nameEn })), hint: "Loops are rejected." },
    { name: "status", label: "Publishing status", type: "select", required: true, options: STATUS_OPTIONS, hint: "Empty categories stay out of the public navigation automatically." },
    { name: "sortOrder", label: "Sort order", type: "number" },
    { name: "imageMediaId", label: "Image media id" },
    ...seoFields,
  ];
  return (
    <ResourceForm name="categories" title="Category" listPath="/categories" fields={fields} record={id === "new" ? null : (rec.data as never)} canWrite={canWrite} canDelete={canWrite}
      defaults={{ status: "DRAFT", sortOrder: 0 }}
      onCreate={(p) => catalogueAdminCreateCategory(p as never) as never} onUpdate={(i, p) => catalogueAdminUpdateCategory(i, p as never) as never} onDelete={(i) => catalogueAdminDeleteCategory(i)} />
  );
}
