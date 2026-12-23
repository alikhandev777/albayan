import { type CanActivate, type ExecutionContext, Inject, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { eq } from "drizzle-orm";
import type { FastifyRequest } from "fastify";
import { adminUserRoles, adminUsers, rolePermissions, roles, type Database } from "@albayan/database";
import { DB } from "../database/database.module";
import { forbidden, unauthorized } from "../common/errors";
import type { Principal } from "../common/request-context";
import { IS_PUBLIC, REQUIRED_ANY_PERMISSIONS, REQUIRED_PERMISSIONS } from "./auth.decorators";
import { JwtKeysService } from "./jwt-keys.service";
import { and, inArray } from "drizzle-orm";

/**
 * Default-deny: every route requires a valid access token unless it is explicitly @Public().
 * Permissions are loaded from the database on each request so role changes and account disabling take effect
 * immediately instead of waiting for token expiry.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(JwtKeysService) private readonly keys: JwtKeysService,
    @Inject(DB) private readonly db: Database,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const req = context.switchToHttp().getRequest<FastifyRequest>();
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) throw unauthorized("AUTH_REQUIRED", "Authentication is required.");
    const claims = await this.keys.verifyAccessToken(header.slice(7).trim());

    const principal = await this.loadPrincipal(claims.sub);
    if (!principal) throw unauthorized("AUTH_SESSION_REVOKED", "This account is no longer active.");
    req.principal = principal;

    const required = this.reflector.getAllAndOverride<string[] | undefined>(REQUIRED_PERMISSIONS, targets) ?? [];
    for (const p of required) if (!principal.permissions.has(p)) throw forbidden();
    const any = this.reflector.getAllAndOverride<string[] | undefined>(REQUIRED_ANY_PERMISSIONS, targets) ?? [];
    if (any.length > 0 && !any.some((p) => principal.permissions.has(p))) throw forbidden();
    return true;
  }

  async loadPrincipal(userId: string): Promise<Principal | null> {
    if (!/^[0-9a-f-]{36}$/i.test(userId)) return null;
    const [user] = await this.db
      .select({ id: adminUsers.id, email: adminUsers.email, name: adminUsers.name, status: adminUsers.status })
      .from(adminUsers)
      .where(eq(adminUsers.id, userId))
      .limit(1);
    if (!user || user.status !== "ACTIVE") return null;

    const roleRows = await this.db
      .select({ roleId: roles.id, key: roles.key })
      .from(adminUserRoles)
      .innerJoin(roles, eq(roles.id, adminUserRoles.roleId))
      .where(eq(adminUserRoles.userId, userId));
    const roleIds = roleRows.map((r) => r.roleId);
    const permRows = roleIds.length
      ? await this.db
          .select({ key: rolePermissions.permissionKey })
          .from(rolePermissions)
          .where(and(inArray(rolePermissions.roleId, roleIds)))
      : [];
    return {
      userId: user.id,
      email: user.email,
      name: user.name,
      roleKeys: roleRows.map((r) => r.key),
      permissions: new Set(permRows.map((p) => p.key)),
    };
  }
}
