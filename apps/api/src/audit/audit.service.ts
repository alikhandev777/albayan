import { Inject, Injectable } from "@nestjs/common";
import { auditLogs, type Database, type DbExecutor } from "@albayan/database";
import { DB } from "../database/database.module";
import type { AuditContext } from "../common/request-context";

export type AuditEntry = {
  action: string;
  entityType: string;
  entityId?: string | null;
  /** Small before/after summary or diff. Never include passwords, tokens or private file content. */
  summary?: Record<string, unknown>;
};

const FORBIDDEN_KEYS = /pass(word)?|token|secret|hash|authorization|cookie/i;

/** Defence in depth: strip anything that looks like a credential before it reaches the log. */
export function scrubSummary(value: unknown, depth = 0): unknown {
  if (depth > 4) return "[truncated]";
  if (Array.isArray(value)) return value.slice(0, 50).map((v) => scrubSummary(v, depth + 1));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = FORBIDDEN_KEYS.test(k) ? "[redacted]" : scrubSummary(v, depth + 1);
    }
    return out;
  }
  if (typeof value === "string" && value.length > 500) return `${value.slice(0, 500)}…`;
  return value;
}

@Injectable()
export class AuditService {
  constructor(@Inject(DB) private readonly db: Database) {}

  /** Pass the open transaction so the audit entry commits or rolls back together with the change it describes. */
  async record(exec: DbExecutor | null, ctx: AuditContext, entry: AuditEntry): Promise<void> {
    await (exec ?? this.db).insert(auditLogs).values({
      actorId: ctx.actorId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId ?? null,
      summary: entry.summary ? (scrubSummary(entry.summary) as Record<string, unknown>) : null,
      ip: ctx.ip,
      userAgent: ctx.userAgent,
      requestId: ctx.requestId,
    });
  }
}
