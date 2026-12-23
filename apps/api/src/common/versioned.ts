import { and, eq, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn, PgTable } from "drizzle-orm/pg-core";
import type { DbExecutor } from "@albayan/database";
import { conflict, notFound } from "./errors";

type VersionedTable = PgTable & { id: AnyPgColumn; version: AnyPgColumn; updatedAt: AnyPgColumn };

/**
 * Optimistic-concurrency update: `UPDATE .. SET version = version + 1 WHERE id = :id AND version = :expected`.
 * Zero rows means either the row is gone (404) or somebody else saved first (409) — a stale write is never applied.
 */
export async function updateVersioned<T extends VersionedTable>(
  exec: DbExecutor,
  table: T,
  id: string,
  expectedVersion: number,
  values: Record<string, unknown>,
  entityLabel: string,
  conflictCode: "VERSION_CONFLICT" | "PRODUCT_VERSION_CONFLICT" = "VERSION_CONFLICT",
): Promise<T["$inferSelect"]> {
  const rows = (await exec
    .update(table)
    .set({ ...values, version: sql`${table.version} + 1`, updatedAt: new Date() } as never)
    .where(and(eq(table.id, id), eq(table.version, expectedVersion)) as SQL)
    .returning()) as Array<T["$inferSelect"]>;
  const row = rows[0];
  if (row) return row;

  const current = (await exec.select({ version: table.version }).from(table as PgTable).where(eq(table.id, id)).limit(1)) as Array<{ version: number }>;
  if (current.length === 0) throw notFound(`${entityLabel} not found.`);
  throw conflict(conflictCode, `This ${entityLabel.toLowerCase()} was changed by another user. Reload it to see the latest version before saving.`, {
    currentVersion: current[0]!.version,
    yourVersion: expectedVersion,
  });
}

/** Strips undefined so a PATCH only touches the fields the client actually sent. */
export function definedOnly<T extends object>(input: T): Partial<T> {
  return Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined)) as Partial<T>;
}
