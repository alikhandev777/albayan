"use client";
import { catalogueAdminListFurniture } from "@albayan/api-client/fetch";
import { ResourceList, StatusBadge, nameLink } from "@/lib/resource";
import { useCan } from "@/lib/session";

export default function FurniturePagesPage() {
  const canWrite = useCan("categories.manage");
  return (
    <ResourceList name="furniture" title="Furniture pages" basePath="/furniture" canCreate={canWrite} createLabel="New furniture page"
      fetchPage={(p) => catalogueAdminListFurniture(p as never)}
      columns={[
        { header: "Page", cell: (f) => nameLink("/furniture", f.id, f.nameEn) },
        { header: "Type", cell: (f) => f.kind.replaceAll("_", " ").toLowerCase() },
        { header: "Slug", cell: (f) => <span className="font-mono text-xs">{f.slug}</span> },
        { header: "Status", cell: (f) => <StatusBadge status={f.status} /> },
      ]} />
  );
}
