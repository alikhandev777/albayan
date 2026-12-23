import { forwardRef, Inject, Injectable } from "@nestjs/common";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { adminUsers, refreshSessions, type Database } from "@albayan/database";
import { DB } from "../database/database.module";
import { ENV, type Env } from "../config/env";
import { AppError, unauthorized } from "../common/errors";
import type { AuditContext, Principal } from "../common/request-context";
import { AuditService } from "../audit/audit.service";
import { JwtKeysService } from "./jwt-keys.service";
import { PasswordService } from "./password.service";
import { AuthGuard } from "./auth.guard";

const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;
/** A refresh token rotated this recently is a benign multi-tab race, not theft. */
const REFRESH_RACE_GRACE_MS = 10_000;

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
const newToken = () => randomBytes(32).toString("base64url");

export type SessionTokens = {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  refreshExpiresAt: Date;
  csrfToken: string;
};

@Injectable()
export class AuthService {
  constructor(
    @Inject(DB) private readonly db: Database,
    @Inject(ENV) private readonly env: Env,
    @Inject(JwtKeysService) private readonly keys: JwtKeysService,
    @Inject(PasswordService) private readonly passwords: PasswordService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(forwardRef(() => AuthGuard)) private readonly guard: AuthGuard,
  ) {}

  async login(
    input: { email: string; password: string },
    meta: { ip: string | null; userAgent: string | null; audit: AuditContext },
  ): Promise<{ tokens: SessionTokens; principal: Principal }> {
    const email = input.email.trim().toLowerCase();
    const [user] = await this.db
      .select()
      .from(adminUsers)
      .where(sql`lower(${adminUsers.email}) = ${email}`)
      .limit(1);

    const invalid = () => unauthorized("AUTH_INVALID_CREDENTIALS", "The email or password is incorrect.");
    if (!user) {
      await this.passwords.verifyDummy(input.password);
      throw invalid();
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new AppError(423, "AUTH_ACCOUNT_LOCKED", "Too many failed attempts. Try again later.");
    }

    const ok = user.status === "ACTIVE" && (await this.passwords.verify(user.passwordHash, input.password));
    if (!ok) {
      // Atomic increment — concurrent guesses cannot undercount.
      const [updated] = await this.db
        .update(adminUsers)
        .set({
          failedLoginCount: sql`${adminUsers.failedLoginCount} + 1`,
          lockedUntil: sql`case when ${adminUsers.failedLoginCount} + 1 >= ${MAX_FAILED_LOGINS} then now() + make_interval(mins => ${LOCK_MINUTES}) else ${adminUsers.lockedUntil} end`,
        })
        .where(eq(adminUsers.id, user.id))
        .returning({ failed: adminUsers.failedLoginCount });
      await this.audit.record(null, { ...meta.audit, actorId: user.id }, {
        action: "AUTH_LOGIN_FAILED",
        entityType: "admin_user",
        entityId: user.id,
        summary: { failedLoginCount: updated?.failed },
      });
      throw invalid();
    }

    if (this.passwords.needsRehash(user.passwordHash)) {
      await this.db.update(adminUsers).set({ passwordHash: await this.passwords.hash(input.password) }).where(eq(adminUsers.id, user.id));
    }
    await this.db
      .update(adminUsers)
      .set({ failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() })
      .where(eq(adminUsers.id, user.id));

    const principal = await this.guard.loadPrincipal(user.id);
    if (!principal) throw invalid();
    const tokens = await this.issueSession(user.id, randomUUID(), meta);
    await this.audit.record(null, { ...meta.audit, actorId: user.id }, { action: "AUTH_LOGIN", entityType: "admin_user", entityId: user.id });
    return { tokens, principal };
  }

  private async issueSession(userId: string, familyId: string, meta: { ip: string | null; userAgent: string | null }, exec: Pick<Database, "insert"> = this.db): Promise<SessionTokens> {
    const refreshToken = newToken();
    const refreshExpiresAt = new Date(Date.now() + this.env.REFRESH_TOKEN_TTL_DAYS * 86_400_000);
    await exec.insert(refreshSessions).values({
      userId,
      familyId,
      tokenHash: hashToken(refreshToken),
      expiresAt: refreshExpiresAt,
      userAgent: meta.userAgent?.slice(0, 300) ?? null,
      ip: meta.ip,
    });
    const { token, expiresIn } = await this.keys.signAccessToken(userId);
    return { accessToken: token, expiresIn, refreshToken, refreshExpiresAt, csrfToken: newToken() };
  }

  /** Rotates the refresh token. Replaying an already-rotated token revokes the whole token family. */
  async refresh(
    presented: string,
    meta: { ip: string | null; userAgent: string | null; audit: AuditContext },
  ): Promise<{ tokens: SessionTokens; principal: Principal }> {
    const hash = hashToken(presented);
    type Outcome = { kind: "ok"; userId: string; familyId: string } | { kind: "fail"; error: AppError };

    const outcome = await this.db.transaction(async (tx): Promise<Outcome> => {
      const [row] = await tx.select().from(refreshSessions).where(eq(refreshSessions.tokenHash, hash)).for("update");
      if (!row) return { kind: "fail", error: unauthorized("AUTH_SESSION_REVOKED", "The session is not valid. Please sign in again.") };
      if (row.revokedAt) return { kind: "fail", error: unauthorized("AUTH_SESSION_REVOKED", "The session has been revoked. Please sign in again.") };

      if (row.rotatedAt) {
        if (Date.now() - row.rotatedAt.getTime() <= REFRESH_RACE_GRACE_MS) {
          return { kind: "fail", error: unauthorized("AUTH_REFRESH_RACE", "The session was just refreshed. Retry the request.") };
        }
        await tx
          .update(refreshSessions)
          .set({ revokedAt: new Date(), revokedReason: "REUSE_DETECTED" })
          .where(and(eq(refreshSessions.familyId, row.familyId), isNull(refreshSessions.revokedAt)));
        await this.audit.record(tx, { ...meta.audit, actorId: row.userId }, {
          action: "AUTH_REFRESH_REUSE_DETECTED",
          entityType: "admin_user",
          entityId: row.userId,
          summary: { familyId: row.familyId },
        });
        return { kind: "fail", error: unauthorized("AUTH_SESSION_REVOKED", "The session has been revoked. Please sign in again.") };
      }
      if (row.expiresAt <= new Date()) {
        return { kind: "fail", error: unauthorized("AUTH_SESSION_REVOKED", "The session has expired. Please sign in again.") };
      }
      await tx.update(refreshSessions).set({ rotatedAt: new Date() }).where(eq(refreshSessions.id, row.id));
      return { kind: "ok", userId: row.userId, familyId: row.familyId };
    });

    // The transaction above commits the revocation/rotation before we throw a failure.
    if (outcome.kind === "fail") throw outcome.error;

    const principal = await this.guard.loadPrincipal(outcome.userId);
    if (!principal) {
      await this.revokeFamily(outcome.familyId, "ACCOUNT_INACTIVE");
      throw unauthorized("AUTH_SESSION_REVOKED", "This account is no longer active.");
    }
    const tokens = await this.issueSession(outcome.userId, outcome.familyId, meta);
    return { tokens, principal };
  }

  async logout(presented: string | undefined, audit: AuditContext): Promise<void> {
    if (!presented) return;
    const [row] = await this.db.select().from(refreshSessions).where(eq(refreshSessions.tokenHash, hashToken(presented))).limit(1);
    if (!row) return;
    await this.revokeFamily(row.familyId, "LOGOUT");
    await this.audit.record(null, { ...audit, actorId: row.userId }, { action: "AUTH_LOGOUT", entityType: "admin_user", entityId: row.userId });
  }

  async revokeFamily(familyId: string, reason: string): Promise<void> {
    await this.db
      .update(refreshSessions)
      .set({ revokedAt: new Date(), revokedReason: reason })
      .where(and(eq(refreshSessions.familyId, familyId), isNull(refreshSessions.revokedAt)));
  }

  /** Revokes every session of a user (password reset, role change, account disable). */
  async revokeAllForUser(userId: string, reason: string): Promise<void> {
    await this.db
      .update(refreshSessions)
      .set({ revokedAt: new Date(), revokedReason: reason })
      .where(and(eq(refreshSessions.userId, userId), isNull(refreshSessions.revokedAt), gt(refreshSessions.expiresAt, new Date())));
  }
}
