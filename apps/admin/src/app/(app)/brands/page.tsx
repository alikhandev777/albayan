"use client";
import { catalogueAdminListBrands } from "@albayan/api-client/fetch";
import { ResourceList, StatusBadge, nameLink } from "@/lib/resource";
import { useCan } from "@/lib/session";

export default function BrandsPage() {
  const canWrite = useCan("brands.manage");
  return (
    <ResourceList name="brands" title="Brands" basePath="/brands" canCreate={canWrite} createLabel="New brand"
      fetchPage={(p) => catalogueAdminListBrands(p as never)}
      columns={[
        { header: "Brand", cell: (b) => nameLink("/brands", b.id, b.nameEn) },
        { header: "Slug", cell: (b) => <span className="font-mono text-xs">{b.slug}</span> },
        { header: "Products", cell: (b) => b.productCount },
        { header: "Status", cell: (b) => <StatusBadge status={b.status} /> },
        { header: "Authorization", cell: (b) => <StatusBadge status={b.authorizationVerification} /> },
      ]} />
  );
}
