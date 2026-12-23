"use client";
import { use, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  catalogueAdminCreateDocument, catalogueAdminCreateProduct, catalogueAdminCreateVariant, catalogueAdminDeleteDocument, catalogueAdminDeleteProduct,
  catalogueAdminDeleteVariant, catalogueAdminGetProduct, catalogueAdminListBrands, catalogueAdminListCategories, catalogueAdminSetProductMedia,
  catalogueAdminUpdateProduct, catalogueAdminUpdateVariant,
} from "@albayan/api-client/fetch";
import { Alert, Badge, Button, Input, Select, Skeleton } from "@albayan/ui";
import { MediaPicker } from "@/components/media";
import { STATUS_OPTIONS, VERIFY_OPTIONS, seoFields, slugField } from "@/lib/fields";
import { ResourceForm, StatusBadge, useRecord, type FieldDef } from "@/lib/resource";
import { useCan } from "@/lib/session";
import { describeError, isConflict, notify } from "@/lib/ui-helpers";

type Product = Awaited<ReturnType<typeof catalogueAdminGetProduct>>;

export default function ProductEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const canCreate = useCan("products.create");
  const canUpdate = useCan("products.update");
  const canDelete = useCan("products.delete");
  const rec = useRecord("products", id, (i) => catalogueAdminGetProduct(i));
  const brands = useQuery({ queryKey: ["admin", "brands", "options"], queryFn: () => catalogueAdminListBrands({ page: 1, pageSize: 100 } as never) });
  const cats = useQuery({ queryKey: ["admin", "categories", "options"], queryFn: () => catalogueAdminListCategories({ page: 1, pageSize: 100 } as never) });
  if ((id !== "new" && rec.isPending) || brands.isPending || cats.isPending) return <Skeleton className="h-96" />;
  if (rec.isError || brands.isError || cats.isError) return <Alert tone="danger" role="alert">{describeError(rec.error ?? brands.error ?? cats.error)}</Alert>;

  const fields: FieldDef[] = [
    { name: "nameEn", label: "Name (English)", required: true, tab: "en" },
    { name: "shortDescriptionEn", label: "Short description (English)", type: "textarea", rows: 2, tab: "en" },
    { name: "descriptionEn", label: "Description (English)", type: "textarea", rows: 8, tab: "en" },
    { name: "nameAr", label: "Name (Arabic)", tab: "ar" },
    { name: "shortDescriptionAr", label: "Short description (Arabic)", type: "textarea", rows: 2, tab: "ar" },
    { name: "descriptionAr", label: "Description (Arabic)", type: "textarea", rows: 8, tab: "ar" },
    { name: "code", label: "Product code / catalogue number", hint: "Unique. Technical codes are never translated." },
    { name: "brandId", label: "Brand", type: "select", options: brands.data!.items.map((b) => ({ value: b.id, label: b.nameEn })) },
    { name: "categoryIds", label: "Categories", type: "multiselect", options: cats.data!.items.map((c) => ({ value: c.id, label: c.nameEn })), hint: "One product, many categories — never duplicate the product." },
    { name: "primaryCategoryId", label: "Primary category", type: "select", options: cats.data!.items.map((c) => ({ value: c.id, label: c.nameEn })) },
    { ...slugField(), required: false },
    { name: "status", label: "Publishing status", type: "select", required: true, options: STATUS_OPTIONS, hint: "A product can only be PUBLISHED when its facts are Verified." },
    { name: "verification", label: "Facts verified?", type: "select", required: true, options: VERIFY_OPTIONS, hint: "Manufacturer, pack sizes, ratings, compatibility and codes must be verified — never guessed." },
    { name: "featured", label: "Featured", type: "checkbox" },
    { name: "specifications", label: "Specifications (JSON list)", type: "json", rows: 10, hint: 'Example: [{ "key": "volume", "labelEn": "Volume", "labelAr": "السعة", "value": "15", "unit": "mL" }]. Only verified facts.' },
    ...seoFields,
    { name: "internalNotes", label: "Internal notes (never public)", type: "textarea", rows: 5, tab: "internal" },
  ];

  return (
    <ResourceForm name="products" title="Product" listPath="/products" fields={fields} record={id === "new" ? null : (rec.data as never)} canWrite={id === "new" ? canCreate : canUpdate} canDelete={canDelete}
      defaults={{ status: "DRAFT", verification: "PENDING", featured: false, specifications: [], categoryIds: [] }}
      onCreate={(p, key) => catalogueAdminCreateProduct(p as never, { headers: { "Idempotency-Key": key } }) as never}
      onUpdate={(i, p) => catalogueAdminUpdateProduct(i, p as never) as never}
      onDelete={(i) => catalogueAdminDeleteProduct(i)}
      extra={() => <ProductPanels product={rec.data as Product} canWrite={canUpdate} />} />
  );
}

// -------------------------------------------------------------------------------- panels

function ProductPanels({ product, canWrite }: { product: Product; canWrite: boolean }) {
  return (
    <div className="space-y-8">
      <VariantsPanel product={product} canWrite={canWrite} />
      <MediaPanel product={product} canWrite={canWrite} />
      <DocumentsPanel product={product} canWrite={canWrite} />
    </div>
  );
}

const VARIANT_FIELDS = [
  ["itemCode", "Item code"], ["labelEn", "Label (English)"], ["labelAr", "Label (Arabic)"], ["packSize", "Pack size"], ["material", "Material"],
  ["capacity", "Capacity"], ["sterility", "Sterility"], ["closure", "Closure"], ["compatibility", "Compatibility"],
] as const;

function VariantsPanel({ product, canWrite }: { product: Product; canWrite: boolean }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin", "products", "one", product.id] });
  return (
    <section aria-labelledby="var-h" className="rounded-lg border border-line bg-white p-6">
      <div className="mb-4 flex items-center justify-between"><h2 id="var-h" className="text-lg font-bold text-navy">Variants</h2>{canWrite ? <Button size="sm" variant="outline" onClick={() => setEditing("new")}>Add variant</Button> : null}</div>
      {product.variants.length === 0 && editing !== "new" ? <p className="text-muted">No variants.</p> : null}
      <ul className="space-y-3">
        {product.variants.map((v) => (
          <li key={v.id} className="rounded-md border border-line p-3">
            {editing === v.id ? (
              <VariantForm productId={product.id} variant={v} onDone={() => { setEditing(null); void refresh(); }} />
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div><p className="font-semibold text-navy">{v.labelEn} {v.itemCode ? <span className="font-mono text-xs text-muted">({v.itemCode})</span> : null}</p>
                  <p className="text-sm text-muted">{[v.packSize, v.material, v.capacity, v.sterility, v.closure].filter(Boolean).join(" · ") || "No attributes"}</p></div>
                <div className="flex items-center gap-2"><StatusBadge status={v.status} /><StatusBadge status={v.verification} />
                  {canWrite ? <><Button size="sm" variant="ghost" onClick={() => setEditing(v.id)}>Edit</Button>
                    <Button size="sm" variant="ghost" onClick={async () => { if (!confirm("Delete this variant?")) return; try { await catalogueAdminDeleteVariant(v.id); notify.ok("Deleted"); void refresh(); } catch (e) { notify.fail(e); } }}>Delete</Button></> : null}
                </div>
              </div>
            )}
          </li>
        ))}
        {editing === "new" ? <li className="rounded-md border border-teal p-3"><VariantForm productId={product.id} onDone={() => { setEditing(null); void refresh(); }} /></li> : null}
      </ul>
    </section>
  );
}

function VariantForm({ productId, variant, onDone }: { productId: string; variant?: Product["variants"][number]; onDone: () => void }) {
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries([...VARIANT_FIELDS.map(([k]) => [k, String((variant as Record<string, unknown> | undefined)?.[k] ?? "")]), ["status", variant?.status ?? "DRAFT"], ["verification", variant?.verification ?? "PENDING"], ["sortOrder", String(variant?.sortOrder ?? 0)]]));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  async function save() {
    setBusy(true); setErr(null);
    try {
      const body = { ...v, sortOrder: Number(v.sortOrder) || 0 } as never;
      if (variant) await catalogueAdminUpdateVariant(variant.id, { ...(body as object), version: variant.version } as never);
      else await catalogueAdminCreateVariant(productId, body);
      notify.ok("Variant saved"); onDone();
    } catch (e) { if (isConflict(e)) setStale(true); setErr(describeError(e)); } finally { setBusy(false); }
  }
  return (
    <div className="space-y-3">
      {err ? <Alert tone={stale ? "warning" : "danger"} role="alert">{err}</Alert> : null}
      <div className="grid gap-3 md:grid-cols-3">
        {VARIANT_FIELDS.map(([k, label]) => (
          <label key={k} className="block text-sm font-semibold text-navy">{label}<Input value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} dir={k === "labelAr" ? "rtl" : undefined} className="mt-1 font-normal" /></label>
        ))}
        <label className="block text-sm font-semibold text-navy">Status<Select value={v.status} onChange={(e) => setV({ ...v, status: e.target.value })} className="mt-1 font-normal">{STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select></label>
        <label className="block text-sm font-semibold text-navy">Facts verified?<Select value={v.verification} onChange={(e) => setV({ ...v, verification: e.target.value })} className="mt-1 font-normal">{VERIFY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select></label>
        <label className="block text-sm font-semibold text-navy">Sort order<Input type="number" value={v.sortOrder} onChange={(e) => setV({ ...v, sortOrder: e.target.value })} className="mt-1 font-normal" /></label>
      </div>
      <div className="flex gap-2"><Button size="sm" loading={busy} onClick={() => void save()}>Save variant</Button><Button size="sm" variant="ghost" onClick={onDone}>Cancel</Button></div>
    </div>
  );
}

function MediaPanel({ product, canWrite }: { product: Product; canWrite: boolean }) {
  const qc = useQueryClient();
  const [items, setItems] = useState(product.media.map((m, i) => ({ ...m, sortOrder: i })));
  const [busy, setBusy] = useState(false);
  const dirty = JSON.stringify(items.map((i) => [i.id, i.isPrimary])) !== JSON.stringify(product.media.map((i) => [i.id, i.isPrimary]));
  async function save() {
    setBusy(true);
    try {
      await catalogueAdminSetProductMedia(product.id, { version: product.version, items: items.map((m, i) => ({ mediaId: m.id, isPrimary: m.isPrimary, sortOrder: i })) });
      notify.ok("Images saved");
      await qc.invalidateQueries({ queryKey: ["admin", "products"] });
    } catch (e) { notify.fail(e); } finally { setBusy(false); }
  }
  return (
    <section aria-labelledby="media-h" className="rounded-lg border border-line bg-white p-6">
      <div className="mb-4 flex items-center justify-between"><h2 id="media-h" className="text-lg font-bold text-navy">Images</h2>
        {canWrite ? <MediaPicker onPick={(m) => !items.some((i) => i.id === m.id) && setItems([...items, { id: m.id, filename: m.filename, url: m.url, altEn: null, altAr: null, isPrimary: items.length === 0, sortOrder: items.length }])} label="Add image" /> : null}</div>
      {items.length === 0 ? <p className="text-muted">No images yet.</p> : null}
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {items.map((m, i) => (
          <li key={m.id} className="rounded-md border border-line p-2">
            {}
            {m.url ? <img src={m.url} alt={m.altEn ?? m.filename} className="aspect-square w-full bg-mint object-contain" /> : null}
            <p className="mt-1 truncate text-xs">{m.filename}</p>
            {!m.altEn ? <Badge tone="warning">no alt text</Badge> : null}
            {canWrite ? <div className="mt-2 flex flex-wrap gap-1">
              <Button size="sm" variant={m.isPrimary ? "primary" : "outline"} onClick={() => setItems(items.map((x) => ({ ...x, isPrimary: x.id === m.id })))}>{m.isPrimary ? "Primary" : "Make primary"}</Button>
              <Button size="sm" variant="ghost" disabled={i === 0} onClick={() => setItems(items.map((x, j) => (j === i - 1 ? items[i]! : j === i ? items[i - 1]! : x)))}>↑</Button>
              <Button size="sm" variant="ghost" onClick={() => setItems(items.filter((x) => x.id !== m.id))}>Remove</Button></div> : null}
          </li>
        ))}
      </ul>
      {canWrite && dirty ? <Button className="mt-4" loading={busy} onClick={() => void save()}>Save images</Button> : null}
    </section>
  );
}

function DocumentsPanel({ product, canWrite }: { product: Product; canWrite: boolean }) {
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin", "products", "one", product.id] });
  return (
    <section aria-labelledby="doc-h" className="rounded-lg border border-line bg-white p-6">
      <h2 id="doc-h" className="mb-1 text-lg font-bold text-navy">Documents</h2>
      <ul className="mb-4 space-y-2">
        {product.documents.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line p-2">
            <span>{d.titleEn} <span className="text-xs text-muted">{d.externalUrl}</span></span>
            <span className="flex items-center gap-2"><StatusBadge status={d.verification} />
              {canWrite ? <Button size="sm" variant="ghost" onClick={async () => { try { await catalogueAdminDeleteDocument(d.id); void refresh(); } catch (e) { notify.fail(e); } }}>Remove</Button> : null}</span>
          </li>
        ))}
      </ul>
      {canWrite ? (
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-sm font-semibold text-navy">Title<Input value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 w-64 font-normal" /></label>
          <label className="text-sm font-semibold text-navy">URL<Input value={url} onChange={(e) => setUrl(e.target.value)} dir="ltr" placeholder="https://…" className="mt-1 w-80 font-normal" /></label>
          <Button size="sm" variant="outline" disabled={!title || !url} onClick={async () => { try { await catalogueAdminCreateDocument(product.id, { titleEn: title, externalUrl: url, type: "DATA_SHEET", verification: "PENDING" } as never); setTitle(""); setUrl(""); void refresh(); notify.ok("Document added (pending verification)"); } catch (e) { notify.fail(e); } }}>Add document</Button>
        </div>
      ) : null}
    </section>
  );
}
