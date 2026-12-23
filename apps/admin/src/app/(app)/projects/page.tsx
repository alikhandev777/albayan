"use client";
import { catalogueAdminListProjects } from "@albayan/api-client/fetch";
import { Badge } from "@albayan/ui";
import { ResourceList, StatusBadge, nameLink } from "@/lib/resource";
import { useCan } from "@/lib/session";

export default function ProjectsPage() {
  const canWrite = useCan("projects.manage");
  return (
    <ResourceList name="projects" title="Projects" basePath="/projects" canCreate={canWrite} createLabel="New project"
      fetchPage={(p) => catalogueAdminListProjects(p as never)}
      columns={[
        { header: "Project", cell: (p) => nameLink("/projects", p.id, p.titleEn) },
        { header: "City", cell: (p) => p.city ?? "—" },
        { header: "Kind", cell: (p) => <Badge tone={p.kind === "COMPLETED" ? "success" : "warning"}>{p.kind.toLowerCase()}</Badge> },
        { header: "Permission to publish", cell: (p) => <StatusBadge status={p.publicationPermission} /> },
        { header: "Status", cell: (p) => <StatusBadge status={p.status} /> },
      ]} />
  );
}
