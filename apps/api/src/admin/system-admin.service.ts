import { Inject, Injectable } from "@nestjs/common";
import { and, asc, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import {
  ALL_PERMISSION_KEYS,
  DEFAULT_SETTINGS,
  PERMISSIONS,
  adminUserRoles,
  adminUsers,
  auditLogs,
  brands,
  categories,
  contentBlocks,
  escapeLike,
  furnitureCategories,
  mediaAssets,
  productDocuments,
  productMedia,
  products,
  projectMedia,
  projects,
  rfqAttachments,
  rfqItems,
  rfqs,
  rolePermissions,
  roles,
  siteSettings,
  type Database,
  type Transaction,
} from "@albayan/database";
import { DB } from "../database/database.module";
import { AuditService } from "../audit/audit.service";
import { AuthService } from "../auth/auth.service";
import { PasswordService, passwordPolicyError } from "../auth/password.service";
import { conflict, notFound, unprocessable } from "../common/errors";
import type { AuditContext } from "../common/request-context";
import { CacheTags, RevalidationService } from "../common/revalidation.service";
import { updateVersioned } from "../common/versioned";
import { STORAGE, type StorageDriver } from "../storage/storage.driver";
import { SETTINGS_KEYS, settingSchemas, type SettingsKey } from "./admin.schemas";
import type { AuditQueryDto, CreateAdminUserDto, MediaQueryDto, UpdateAdminUserDto, UpdateMediaDto, UpdateRolePermissionsDto, UpsertContentDto, UserQueryDto } from "./admin.dto";
import { pageResult } from "../common/pagination";

const like = (q: string) => `%${escapeLike(q.toLowerCase())}%`;

@Injectable()
export class SystemAdminService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(RevalidationService) private readonly revalidate: RevalidationService,
    @Inject(AuthService) private readonly auth: AuthService,
    @Inject(PasswordService) private readonly passwords: PasswordService,
    @Inject(STORAGE) private readonly storage: StorageDriver,
  ) {}

  // ====================================================================== media library

  private mediaView(m: typeof mediaAssets.$inferSelect) {
    return {
      id: m.id, storageKey: m.storageKey, visibility: m.visibility, mimeType: m.mimeType, sizeBytes: m.sizeBytes, originalFilename: m.originalFilename,
      altEn: m.altEn, altAr: m.altAr, width: m.width, height: m.height, url: m.visibility === "PUBLIC" ? this.storage.publicUrl(m.storageKey) : null,
      createdAt: m.createdAt.toISOString(),
    };
  }

  async listMedia(q: MediaQueryDto) {
    // Private RFQ attachments live in the same table but are NOT part of the library.
    const where: SQL[] = [eq(mediaAssets.visibility, q.visibility ?? "PUBLIC")];
    if (q.q) where.push(sql`lower(${mediaAssets.originalFilename}) like ${like(q.q)} escape '\\'`);
    if (q.visibility === "PRIVATE") where.push(sql`false`);
    const cond = and(...where);
    const [{ total } = { total: 0 }] = await this.db.select({ total: sql<number>`count(*)::int` }).from(mediaAssets).where(cond);
    const rows = await this.db.select().from(mediaAssets).where(cond).orderBy(desc(mediaAssets.createdAt), desc(mediaAssets.id)).limit(q.pageSize).offset((q.page - 1) * q.pageSize);
    return pageResult(rows.map((r) => this.mediaView(r)), q.page, q.pageSize, total);
  }

  async updateMedia(id: string, input: UpdateMediaDto, ctx: AuditContext) {
    return this.db.transaction(async (tx) => {
      const values = Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined));
      const [row] = await tx.update(mediaAssets).set(values).where(and(eq(mediaAssets.id, id), eq(mediaAssets.visibility, "PUBLIC"))).returning();
      if (!row) throw notFound("Media not found.");
      await this.audit.record(tx, ctx, { action: "MEDIA_UPDATED", entityType: "media", entityId: id, summary: { changed: Object.keys(values) } });
      // Alt text appears on public pages that use the image.
      await this.revalidate.enqueue(tx, [CacheTags.products, CacheTags.brands, CacheTags.categories, CacheTags.furniture, CacheTags.projects]);
      return this.mediaView(row);
    });
  }

  async mediaUsage(id: string, exec: Database | Transaction = this.db) {
    const [m] = await exec.select({ id: mediaAssets.id }).from(mediaAssets).where(eq(mediaAssets.id, id));
    if (!m) throw notFound("Media not found.");
    const usages: Array<{ type: string; id: string; label: string }> = [];
    const push = (type: string, rows: Array<{ id: string; label: string }>) => rows.forEach((r) => usages.push({ type, ...r }));
    push("product", await exec.select({ id: products.id, label: products.nameEn }).from(productMedia).innerJoin(products, eq(products.id, productMedia.productId)).where(eq(productMedia.mediaId, id)));
    push("product-document", await exec.select({ id: products.id, label: productDocuments.titleEn }).from(productDocuments).innerJoin(products, eq(products.id, productDocuments.productId)).where(eq(productDocuments.mediaId, id)));
    push("project", await exec.select({ id: projects.id, label: projects.titleEn }).from(projectMedia).innerJoin(projects, eq(projects.id, projectMedia.projectId)).where(eq(projectMedia.mediaId, id)));
    push("brand-logo", await exec.select({ id: brands.id, label: brands.nameEn }).from(brands).where(eq(brands.logoMediaId, id)));
    push("category-image", await exec.select({ id: categories.id, label: categories.nameEn }).from(categories).where(eq(categories.imageMediaId, id)));
    push("furniture-image", await exec.select({ id: furnitureCategories.id, label: furnitureCategories.nameEn }).from(furnitureCategories).where(eq(furnitureCategories.imageMediaId, id)));
    push("rfq-attachment", await exec.select({ id: rfqAttachments.rfqId, label: sql<string>`'RFQ attachment'` }).from(rfqAttachments).where(eq(rfqAttachments.mediaAssetId, id)));
    return { id, inUse: usages.length > 0, usages };
  }

  async deleteMedia(id: string, ctx: AuditContext) {
    let storageKey = "";
    await this.db.transaction(async (tx) => {
      const [m] = await tx.select().from(mediaAssets).where(eq(mediaAssets.id, id)).for("update");
      if (!m || m.visibility !== "PUBLIC") throw notFound("Media not found.");
      const usage = await this.mediaUsage(id, tx);
      if (usage.inUse) throw conflict("IN_USE", `This file is used by ${usage.usages.length} item(s). Remove it from them before deleting.`, { usages: usage.usages.slice(0, 20) });
      await tx.delete(mediaAssets).where(eq(mediaAssets.id, id));
      await this.audit.record(tx, ctx, { action: "MEDIA_DELETED", entityType: "media", entityId: id, summary: { filename: m.originalFilename } });
      storageKey = m.storageKey;
    });
    // Object removal is best-effort AFTER commit; an orphaned object is harmless, a dangling DB reference is not.
    await this.storage.delete("PUBLIC", storageKey).catch(() => undefined);
  }

  // ====================================================================== content blocks & settings

  async listContent() {
    const rows = await this.db.select().from(contentBlocks).orderBy(asc(contentBlocks.key));
    return { items: rows.map((r) => ({ key: r.key, contentEn: r.contentEn, contentAr: r.contentAr, status: r.status, updatedAt: r.updatedAt.toISOString(), version: r.version })) };
  }

  async upsertContent(key: string, input: UpsertContentDto, userId: string, ctx: AuditContext) {
    return this.db.transaction(async (tx) => {
      const [existing] = await tx.select().from(contentBlocks).where(eq(contentBlocks.key, key)).for("update");
      let row: typeof contentBlocks.$inferSelect;
      if (!existing) {
        if (input.version !== undefined) throw notFound("Content block not found.");
        [row] = await tx.insert(contentBlocks).values({ key, contentEn: input.contentEn, contentAr: input.contentAr, status: input.status, updatedBy: userId }).returning() as [typeof contentBlocks.$inferSelect];
      } else {
        if (input.version === undefined) throw conflict("VERSION_CONFLICT", "This content already exists. Reload it before editing.", { currentVersion: existing.version });
        const updated = await tx
          .update(contentBlocks)
          .set({ contentEn: input.contentEn, contentAr: input.contentAr, status: input.status, updatedBy: userId, version: sql`${contentBlocks.version} + 1`, updatedAt: new Date() })
          .where(and(eq(contentBlocks.key, key), eq(contentBlocks.version, input.version)))
          .returning();
        if (!updated[0]) throw conflict("VERSION_CONFLICT", "This content was changed by another user. Reload it before saving.", { currentVersion: existing.version });
        row = updated[0];
      }
      await this.audit.record(tx, ctx, { action: existing ? "CONTENT_UPDATED" : "CONTENT_CREATED", entityType: "content_block", entityId: key, summary: { status: input.status } });
      await this.revalidate.enqueue(tx, [CacheTags.content]);
      return { key: row.key, contentEn: row.contentEn, contentAr: row.contentAr, status: row.status, updatedAt: row.updatedAt.toISOString(), version: row.version };
    });
  }

  async listSettings() {
    const rows = await this.db.select().from(siteSettings);
    const byKey = new Map(rows.map((r) => [r.key, r]));
    return {
      items: SETTINGS_KEYS.map((key) => {
        const r = byKey.get(key);
        return { key, value: r?.value ?? (DEFAULT_SETTINGS as Record<string, unknown>)[key], updatedAt: r ? r.updatedAt.toISOString() : null, version: r?.version ?? null };
      }),
    };
  }

  async updateSetting(key: string, value: unknown, version: number | undefined, userId: string, ctx: AuditContext) {
    if (!SETTINGS_KEYS.includes(key as SettingsKey)) throw notFound("Unknown setting.");
    const parsed = settingSchemas[key as SettingsKey].safeParse(value);
    if (!parsed.success) {
      throw unprocessable("VALIDATION_FAILED", "The setting is not valid.", {
        issues: parsed.error.issues.map((i) => ({ path: i.path.map(String).join("."), message: i.message, code: i.code })),
      });
    }
    return this.db.transaction(async (tx) => {
      const [existing] = await tx.select().from(siteSettings).where(eq(siteSettings.key, key)).for("update");
      let row: typeof siteSettings.$inferSelect;
      if (!existing) {
        [row] = await tx.insert(siteSettings).values({ key, value: parsed.data, updatedBy: userId }).returning() as [typeof siteSettings.$inferSelect];
      } else {
        if (version === undefined || existing.version !== version) {
          throw conflict("VERSION_CONFLICT", "This setting was changed by another user. Reload it before saving.", { currentVersion: existing.version });
        }
        const updated = await tx
          .update(siteSettings)
          .set({ value: parsed.data, updatedBy: userId, version: sql`${siteSettings.version} + 1`, updatedAt: new Date() })
          .where(and(eq(siteSettings.key, key), eq(siteSettings.version, version)))
          .returning();
        if (!updated[0]) throw conflict("VERSION_CONFLICT", "This setting was changed by another user.");
        row = updated[0];
      }
      await this.audit.record(tx, ctx, { action: "SETTING_UPDATED", entityType: "setting", entityId: key, summary: { key } });
      await this.revalidate.enqueue(tx, [CacheTags.settings, CacheTags.content]);
      return { key, value: row.value, updatedAt: row.updatedAt.toISOString(), version: row.version };
    });
  }

  // ====================================================================== users & roles

  async listUsers(q: UserQueryDto) {
    const cond = q.q ? sql`(lower(${adminUsers.email}) like ${like(q.q)} escape '\\' or lower(${adminUsers.name}) like ${like(q.q)} escape '\\')` : undefined;
    const [{ total } = { total: 0 }] = await this.db.select({ total: sql<number>`count(*)::int` }).from(adminUsers).where(cond);
    const rows = await this.db.select().from(adminUsers).where(cond).orderBy(asc(adminUsers.name), asc(adminUsers.id)).limit(q.pageSize).offset((q.page - 1) * q.pageSize);
    const roleRows = rows.length
      ? await this.db.select({ userId: adminUserRoles.userId, key: roles.key }).from(adminUserRoles).innerJoin(roles, eq(roles.id, adminUserRoles.roleId)).where(inArray(adminUserRoles.userId, rows.map((r) => r.id)))
      : [];
    return pageResult(rows.map((u) => this.userView(u, roleRows.filter((r) => r.userId === u.id).map((r) => r.key))), q.page, q.pageSize, total);
  }

  private userView(u: typeof adminUsers.$inferSelect, roleKeys: string[]) {
    return { id: u.id, email: u.email, name: u.name, status: u.status, roles: roleKeys.sort(), lastLoginAt: u.lastLoginAt?.toISOString() ?? null, createdAt: u.createdAt.toISOString(), version: u.version };
  }

  private async resolveRoles(tx: Transaction, keys: string[]) {
    const unique = [...new Set(keys)];
    const found = await tx.select({ id: roles.id, key: roles.key }).from(roles).where(inArray(roles.key, unique));
    if (found.length !== unique.length) throw unprocessable("VALIDATION_FAILED", "One of the selected roles does not exist.");
    return found;
  }

  async createUser(input: CreateAdminUserDto, ctx: AuditContext) {
    const problem = passwordPolicyError(input.password);
    if (problem) throw unprocessable("VALIDATION_FAILED", problem, { issues: [{ path: "password", message: problem, code: "custom" }] });
    const hash = await this.passwords.hash(input.password);
    return this.db.transaction(async (tx) => {
      const roleRows = await this.resolveRoles(tx, input.roleKeys);
      const [user] = await tx.insert(adminUsers).values({ email: input.email, name: input.name, passwordHash: hash }).returning();
      await tx.insert(adminUserRoles).values(roleRows.map((r) => ({ userId: user!.id, roleId: r.id })));
      await this.audit.record(tx, ctx, { action: "ADMIN_USER_CREATED", entityType: "admin_user", entityId: user!.id, summary: { email: input.email, roles: input.roleKeys } });
      return this.userView(user!, input.roleKeys);
    });
  }

  async updateUser(id: string, input: UpdateAdminUserDto, actorId: string, ctx: AuditContext) {
    const newHash = input.newPassword ? await this.assertAndHash(input.newPassword) : undefined;
    let revokeSessions: string | null = null;
    const result = await this.db.transaction(async (tx) => {
      const [cur] = await tx.select().from(adminUsers).where(eq(adminUsers.id, id)).for("update");
      if (!cur) throw notFound("User not found.");
      const currentRoles = await tx.select({ key: roles.key }).from(adminUserRoles).innerJoin(roles, eq(roles.id, adminUserRoles.roleId)).where(eq(adminUserRoles.userId, id));
      const wasSuper = currentRoles.some((r) => r.key === "super_admin") && cur.status === "ACTIVE";
      const nextRoleKeys = input.roleKeys ?? currentRoles.map((r) => r.key);
      const nextStatus = input.status ?? cur.status;
      const willBeSuper = nextRoleKeys.includes("super_admin") && nextStatus === "ACTIVE";

      if (id === actorId && (nextStatus !== "ACTIVE" || (wasSuper && !willBeSuper))) {
        throw unprocessable("VALIDATION_FAILED", "You cannot disable your own account or remove your own super-admin role.");
      }
      if (wasSuper && !willBeSuper) {
        // Serialise concurrent demotions so the system can never be left without a super admin.
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext('albayan:last-super-admin'))`);
        const [{ n } = { n: 0 }] = await tx
          .select({ n: sql<number>`count(distinct ${adminUsers.id})::int` })
          .from(adminUsers)
          .innerJoin(adminUserRoles, eq(adminUserRoles.userId, adminUsers.id))
          .innerJoin(roles, and(eq(roles.id, adminUserRoles.roleId), eq(roles.key, "super_admin")))
          .where(eq(adminUsers.status, "ACTIVE"));
        if (n <= 1) throw unprocessable("VALIDATION_FAILED", "At least one active super admin must remain.");
      }

      const values: Record<string, unknown> = {};
      if (input.name !== undefined) values.name = input.name;
      if (input.status !== undefined) values.status = input.status;
      if (newHash) { values.passwordHash = newHash; values.mustResetPassword = false; values.failedLoginCount = 0; values.lockedUntil = null; }
      const row = await updateVersioned(tx, adminUsers, id, input.version, values, "User");
      if (input.roleKeys) {
        const roleRows = await this.resolveRoles(tx, input.roleKeys);
        await tx.delete(adminUserRoles).where(eq(adminUserRoles.userId, id));
        await tx.insert(adminUserRoles).values(roleRows.map((r) => ({ userId: id, roleId: r.id })));
      }
      if (input.status === "DISABLED" || input.roleKeys || newHash) revokeSessions = id;
      await this.audit.record(tx, ctx, {
        action: input.roleKeys ? "ADMIN_ROLE_CHANGED" : input.status ? `ADMIN_USER_${input.status}` : newHash ? "ADMIN_PASSWORD_RESET" : "ADMIN_USER_UPDATED",
        entityType: "admin_user",
        entityId: id,
        summary: { changed: Object.keys(values).filter((k) => k !== "passwordHash"), roles: input.roleKeys, passwordChanged: !!newHash },
      });
      return this.userView(row, nextRoleKeys);
    });
    // After commit: kill live sessions so a disabled/demoted/reset user cannot keep refreshing.
    if (revokeSessions) await this.auth.revokeAllForUser(revokeSessions, "ADMIN_CHANGE");
    return result;
  }

  private async assertAndHash(password: string) {
    const problem = passwordPolicyError(password);
    if (problem) throw unprocessable("VALIDATION_FAILED", problem, { issues: [{ path: "newPassword", message: problem, code: "custom" }] });
    return this.passwords.hash(password);
  }

  async listRoles() {
    const [roleRows, permRows] = await Promise.all([
      this.db.select().from(roles).orderBy(asc(roles.name), asc(roles.id)),
      this.db.select().from(rolePermissions),
    ]);
    return {
      items: roleRows.map((r) => ({ id: r.id, key: r.key, name: r.name, description: r.description, isSystem: r.isSystem, permissions: permRows.filter((p) => p.roleId === r.id).map((p) => p.permissionKey).sort(), version: r.version })),
      allPermissions: ALL_PERMISSION_KEYS.map((key) => ({ key, description: PERMISSIONS[key] })),
    };
  }

  async updateRolePermissions(id: string, input: UpdateRolePermissionsDto, ctx: AuditContext) {
    const unknown = input.permissions.filter((p) => !ALL_PERMISSION_KEYS.includes(p as never));
    if (unknown.length) throw unprocessable("VALIDATION_FAILED", `Unknown permission: ${unknown[0]}`);
    const affected: string[] = [];
    const result = await this.db.transaction(async (tx) => {
      const [role] = await tx.select().from(roles).where(eq(roles.id, id)).for("update");
      if (!role) throw notFound("Role not found.");
      if (role.key === "super_admin") throw unprocessable("VALIDATION_FAILED", "The super admin role always has every permission and cannot be edited.");
      const row = await updateVersioned(tx, roles, id, input.version, {}, "Role");
      await tx.delete(rolePermissions).where(eq(rolePermissions.roleId, id));
      const perms = [...new Set(input.permissions)];
      if (perms.length) await tx.insert(rolePermissions).values(perms.map((permissionKey) => ({ roleId: id, permissionKey })));
      const users = await tx.select({ userId: adminUserRoles.userId }).from(adminUserRoles).where(eq(adminUserRoles.roleId, id));
      affected.push(...users.map((u) => u.userId));
      await this.audit.record(tx, ctx, { action: "ADMIN_ROLE_PERMISSIONS_CHANGED", entityType: "role", entityId: id, summary: { key: role.key, permissions: perms } });
      return { id, key: role.key, name: role.name, description: role.description, isSystem: role.isSystem, permissions: perms.sort(), version: row.version };
    });
    return result;
  }

  // ====================================================================== audit log & dashboard

  listAudit(q: AuditQueryDto) {
    // Audit ids are bigint, so this log uses its own (timestamp, id) keyset cursor instead of the generic uuid one.
    return this.listAuditKeyset(q);
  }

  private async listAuditKeyset(q: AuditQueryDto) {
    const where: SQL[] = [];
    if (q.entityType) where.push(eq(auditLogs.entityType, q.entityType));
    if (q.action) where.push(eq(auditLogs.action, q.action));
    if (q.actorId) where.push(eq(auditLogs.actorId, q.actorId));
    if (q.cursor) {
      const c = this.decodeAuditCursor(q.cursor);
      where.push(sql`(${auditLogs.createdAt}, ${auditLogs.id}) < (${c.ts}::timestamptz, ${c.id}::bigint)`);
    }
    const rows = await this.db
      .select({
        id: auditLogs.id, actorId: auditLogs.actorId, actorName: adminUsers.name, action: auditLogs.action, entityType: auditLogs.entityType,
        entityId: auditLogs.entityId, summary: auditLogs.summary, createdAt: auditLogs.createdAt, ts: sql<string>`${auditLogs.createdAt}::text`,
      })
      .from(auditLogs)
      .leftJoin(adminUsers, eq(adminUsers.id, auditLogs.actorId))
      .where(where.length ? and(...where) : undefined)
      .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
      .limit(q.limit + 1);
    const hasMore = rows.length > q.limit;
    const items = hasMore ? rows.slice(0, q.limit) : rows;
    const last = items[items.length - 1];
    return {
      items: items.map((r) => ({ id: r.id.toString(), actorId: r.actorId, actorName: r.actorName, action: r.action, entityType: r.entityType, entityId: r.entityId, summary: r.summary, createdAt: r.createdAt.toISOString() })),
      hasMore,
      nextCursor: hasMore && last ? Buffer.from(JSON.stringify({ ts: last.ts, id: last.id.toString() })).toString("base64url") : null,
    };
  }

  private decodeAuditCursor(raw: string): { ts: string; id: string } {
    try {
      const v = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as { ts?: unknown; id?: unknown };
      if (typeof v.ts === "string" && typeof v.id === "string" && /^\d+$/.test(v.id) && v.ts.length < 64) return { ts: v.ts, id: v.id };
    } catch {
      /* fall through */
    }
    throw unprocessable("BAD_REQUEST", "The pagination cursor is invalid.");
  }

  async dashboard(perms: ReadonlySet<string>) {
    const canRfq = perms.has("rfqs.read");
    const canCat = perms.has("products.read");
    const [rfqBlock, catBlock] = await Promise.all([canRfq ? this.rfqStats() : null, canCat ? this.catalogueStats() : null]);
    return { rfqs: rfqBlock, catalogue: catBlock };
  }

  private async rfqStats() {
    const rows = (await this.db.execute(sql`
      select
        count(*) filter (where created_at >= date_trunc('day', now() at time zone 'Asia/Riyadh') at time zone 'Asia/Riyadh')::int as today,
        count(*) filter (where created_at >= now() - interval '7 days')::int as week
      from ${rfqs}`)) as unknown as Array<{ today: number; week: number }>;
    const byStatus = await this.db.select({ k: rfqs.status, n: sql<number>`count(*)::int` }).from(rfqs).groupBy(rfqs.status);
    const byType = await this.db.select({ k: rfqs.type, n: sql<number>`count(*)::int` }).from(rfqs).groupBy(rfqs.type);
    const top = await this.db
      .select({ name: sql<string>`min(${rfqItems.productNameSnapshot})`, code: sql<string | null>`min(${rfqItems.productCodeSnapshot})`, count: sql<number>`count(*)::int` })
      .from(rfqItems)
      .innerJoin(rfqs, eq(rfqs.id, rfqItems.rfqId))
      .where(sql`${rfqs.createdAt} >= now() - interval '90 days'`)
      .groupBy(sql`coalesce(${rfqItems.productId}::text, lower(${rfqItems.productNameSnapshot}))`)
      .orderBy(sql`count(*) desc`, sql`min(${rfqItems.productNameSnapshot})`)
      .limit(10);
    return {
      today: Number(rows[0]?.today ?? 0),
      thisWeek: Number(rows[0]?.week ?? 0),
      byStatus: Object.fromEntries(byStatus.map((r) => [r.k, r.n])),
      byType: Object.fromEntries(byType.map((r) => [r.k, r.n])),
      topRequested: top,
    };
  }

  private async catalogueStats() {
    const rows = (await this.db.execute(sql`
      select
        count(*) filter (where status = 'PUBLISHED')::int as published,
        count(*) filter (where status = 'DRAFT')::int as draft,
        count(*) filter (where status <> 'ARCHIVED' and (name_ar is null or description_ar is null))::int as missing_ar,
        count(*) filter (where status <> 'ARCHIVED' and not exists (select 1 from product_media pm where pm.product_id = products.id))::int as missing_media,
        count(*) filter (where status <> 'ARCHIVED' and verification <> 'VERIFIED')::int as unverified
      from products`)) as unknown as Array<{ published: number; draft: number; missing_ar: number; missing_media: number; unverified: number }>;
    const r = rows[0];
    return { productsPublished: Number(r?.published ?? 0), productsDraft: Number(r?.draft ?? 0), missingArabic: Number(r?.missing_ar ?? 0), missingMedia: Number(r?.missing_media ?? 0), unverified: Number(r?.unverified ?? 0) };
  }
}

