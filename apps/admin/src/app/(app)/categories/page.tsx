"use client";
import { catalogueAdminListCategories } from "@albayan/api-client/fetch";
import { ResourceList, StatusBadge, nameLink } from "@/lib/resource";
import { useCan } from "@/lib/session";

export default function CategoriesPage() {
  const canWrite = useCan("categories.manage");
  return (
    <ResourceList name="categories" title="Categories" basePath="/categories" canCreate={canWrite} createLabel="New category"
      fetchPage={(p) => catalogueAdminListCategories(p as never)}
      columns={[
        { header: "Category", cell: (c) => nameLink("/categories", c.id, c.nameEn) },
        { header: "Slug", cell: (c) => <span className="font-mono text-xs">{c.slug}</span> },
        { header: "Products", cell: (c) => c.productCount },
        { header: "Order", cell: (c) => c.sortOrder },
        { header: "Status", cell: (c) => <StatusBadge status={c.status} /> },
      ]} />
  );
}
