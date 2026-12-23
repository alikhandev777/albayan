"use client";
import { useQuery } from "@tanstack/react-query";
import { catalogueAdminListBrands, catalogueAdminListProducts } from "@albayan/api-client/fetch";
import { Badge } from "@albayan/ui";
import { ResourceList, StatusBadge, nameLink } from "@/lib/resource";
import { useCan } from "@/lib/session";

export default function ProductsPage() {
  const canCreate = useCan("products.create");
  const brands = useQuery({ queryKey: ["admin", "brands", "options"], queryFn: () => catalogueAdminListBrands({ page: 1, pageSize: 100 } as never) });
  return (
    <ResourceList name="products" title="Products" basePath="/products" canCreate={canCreate} createLabel="New product"
      fetchPage={(p) => catalogueAdminListProducts(p as never)}
      extraFilters={[
        { key: "brandId", label: "All brands", options: (brands.data?.items ?? []).map((b) => ({ value: b.id, label: b.nameEn })) },
        { key: "verification", label: "Any verification", options: [{ value: "PENDING", label: "Pending" }, { value: "VERIFIED", label: "Verified" }, { value: "REJECTED", label: "Rejected" }] },
        { key: "missingTranslation", label: "Translation", options: [{ value: "true", label: "Missing Arabic" }] },
        { key: "missingMedia", label: "Media", options: [{ value: "true", label: "Missing images" }] },
        { key: "featured", label: "Featured", options: [{ value: "true", label: "Featured only" }] },
      ]}
      columns={[
        { header: "Product", cell: (p) => nameLink("/products", p.id, p.nameEn) },
        { header: "Code", cell: (p) => <span className="font-mono text-xs">{p.code ?? "—"}</span> },
        { header: "Brand", cell: (p) => p.brandName ?? "—" },
        { header: "Variants", cell: (p) => p.variantCount },
        { header: "Status", cell: (p) => <StatusBadge status={p.status} /> },
        { header: "Verified", cell: (p) => <StatusBadge status={p.verification} /> },
        { header: "Gaps", cell: (p) => (<span className="flex gap-1">{!p.hasArabic ? <Badge tone="warning">no Arabic</Badge> : null}{!p.hasMedia ? <Badge tone="warning">no image</Badge> : null}</span>) },
      ]} />
  );
}
