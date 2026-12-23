/** Single source of truth for RBAC permission keys. Enforced by the API; the admin UI only mirrors them for UX. */
export const PERMISSIONS = {
  "products.read": "View products and variants",
  "products.create": "Create products and variants",
  "products.update": "Edit and publish products and variants",
  "products.delete": "Delete unreferenced products",
  "brands.manage": "Manage brands",
  "categories.manage": "Manage categories and furniture categories",
  "projects.manage": "Manage projects",
  "media.manage": "Manage the media library",
  "content.manage": "Manage website content, SEO and translations",
  "rfqs.read": "View quotation requests and attachments",
  "rfqs.update": "Update quotation request status",
  "rfqs.export": "Export quotation requests",
  "rfqs.override_status": "Force an RFQ status change outside the normal workflow",
  "users.manage": "Manage admin users",
  "roles.manage": "Manage roles and permissions",
  "settings.manage": "Manage site settings",
  "audit.read": "View audit logs",
} as const;

export type PermissionKey = keyof typeof PERMISSIONS;
export const ALL_PERMISSION_KEYS = Object.keys(PERMISSIONS) as PermissionKey[];

export const SYSTEM_ROLES: Record<string, { name: string; description: string; permissions: PermissionKey[] }> = {
  super_admin: {
    name: "Super admin",
    description: "Full access",
    permissions: ALL_PERMISSION_KEYS,
  },
  catalogue_manager: {
    name: "Catalogue manager",
    description: "Manages products, brands, categories, projects, media and content",
    permissions: [
      "products.read",
      "products.create",
      "products.update",
      "products.delete",
      "brands.manage",
      "categories.manage",
      "projects.manage",
      "media.manage",
      "content.manage",
    ],
  },
  sales: {
    name: "Sales",
    description: "Works quotation requests",
    permissions: ["rfqs.read", "rfqs.update", "products.read"],
  },
};
