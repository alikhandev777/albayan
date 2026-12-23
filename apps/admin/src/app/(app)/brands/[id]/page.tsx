"use client";
import { use } from "react";
import { catalogueAdminCreateBrand, catalogueAdminDeleteBrand, catalogueAdminGetBrand, catalogueAdminUpdateBrand } from "@albayan/api-client/fetch";
import { Alert, Skeleton } from "@albayan/ui";
import { STATUS_OPTIONS, VERIFY_OPTIONS, seoFields, slugField } from "@/lib/fields";
import { ResourceForm, useRecord, type FieldDef } from "@/lib/resource";
import { describeError } from "@/lib/ui-helpers";
import { useCan } from "@/lib/session";

const FIELDS: FieldDef[] = [
  { name: "nameEn", label: "Name (English)", required: true, tab: "en" },
  { name: "descriptionEn", label: "Product coverage / description (English)", type: "textarea", rows: 6, tab: "en" },
  { name: "nameAr", label: "Name (Arabic)", tab: "ar" },
  { name: "descriptionAr", label: "Description (Arabic)", type: "textarea", rows: 6, tab: "ar" },
  slugField(),
  { name: "status", label: "Publishing status", type: "select", required: true, options: STATUS_OPTIONS },
  { name: "profileGroup", label: "Company-profile group number", type: "number", hint: "Position in the supplied company profile (internal reference)." },
  { name: "sortOrder", label: "Sort order", type: "number" },
  { name: "manufacturerCatalogueUrl", label: "Manufacturer catalogue URL", hint: "Shown as 'View Manufacturer Catalogue'." },
  { name: "logoMediaId", label: "Logo media id", hint: "Paste an id from the Media library (approved logo artwork only)." },
  { name: "authorizationVerification", label: "Authorization claim verified?", type: "select", required: true, tab: "details", options: VERIFY_OPTIONS, hint: "An approved claim is shown publicly ONLY when this is Verified." },
  { name: "approvedClaimEn", label: "Approved claim (English)", type: "textarea", rows: 3, tab: "details", hint: "Describe authorization only within the scope and validity of the current letter. Never imply distributor status without documentation." },
  { name: "approvedClaimAr", label: "Approved claim (Arabic)", type: "textarea", rows: 3, tab: "details" },
  ...seoFields,
  { name: "internalNotes", label: "Internal notes (never public)", type: "textarea", rows: 5, tab: "internal" },
];

export default function BrandEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const canWrite = useCan("brands.manage");
  const rec = useRecord("brands", id, (i) => catalogueAdminGetBrand(i));
  if (id !== "new" && rec.isPending) return <Skeleton className="h-96" />;
  if (rec.isError) return <Alert tone="danger" role="alert">{describeError(rec.error)}</Alert>;
  return (
    <ResourceForm name="brands" title="Brand" listPath="/brands" fields={FIELDS} record={id === "new" ? null : (rec.data as never)} canWrite={canWrite} canDelete={canWrite}
      defaults={{ status: "DRAFT", authorizationVerification: "PENDING", sortOrder: 0 }}
      onCreate={(p) => catalogueAdminCreateBrand(p as never) as never} onUpdate={(i, p) => catalogueAdminUpdateBrand(i, p as never) as never} onDelete={(i) => catalogueAdminDeleteBrand(i)} />
  );
}
