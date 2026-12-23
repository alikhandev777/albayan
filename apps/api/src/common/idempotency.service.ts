import { Inject, Injectable } from "@nestjs/common";
import { createHash } from "node:crypto";
import { and, eq, lt } from "drizzle-orm";
import { idempotencyRecords, type Database, type Transaction } from "@albayan/database";
import { DB } from "../database/database.module";
import { conflict, badRequest } from "./errors";

const TTL_MS = 24 * 60 * 60 * 1000;
const KEY_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;

/** Deterministic JSON (sorted keys) so semantically equal bodies hash equally. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    return `{${Object.keys(obj)
      .filter((k) => obj[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

export const hashRequest = (body: unknown) => createHash("sha256").update(canonicalJson(body)).digest("hex");

export type IdempotentResult<T> = { replayed: boolean; status: number; body: T };

export function assertIdempotencyKey(raw: string | string[] | undefined): string {
  const key = Array.isArray(raw) ? raw[0] : raw;
  if (!key) throw badRequest("IDEMPOTENCY_KEY_REQUIRED", "The Idempotency-Key header is required.");
  if (!KEY_PATTERN.test(key)) throw badRequest("IDEMPOTENCY_KEY_REQUIRED", "The Idempotency-Key header must be 16–128 URL-safe characters (a UUID is recommended).");
  return key;
}

/**
 * Server-validated idempotency backed by a unique (scope, key) constraint.
 *
 * The record is inserted INSIDE the same transaction as the business change. Therefore:
 *  - a concurrent duplicate blocks on the unique index until the first transaction finishes;
 *  - if the first commits, the duplicate sees the conflict and replays the stored response (no second RFQ);
 *  - if the first rolls back, the key is released and the duplicate runs normally.
 */
@Injectable()
export class IdempotencyService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async run<T>(
    args: { scope: string; key: string; method: string; route: string; request: unknown; successStatus: number },
    work: (tx: Transaction) => Promise<T>,
  ): Promise<IdempotentResult<T>> {
    const requestHash = hashRequest(args.request);
    return this.db.transaction(async (tx) => {
      const inserted = await tx
        .insert(idempotencyRecords)
        .values({
          scope: args.scope,
          key: args.key,
          method: args.method,
          route: args.route,
          requestHash,
          status: "IN_PROGRESS",
          expiresAt: new Date(Date.now() + TTL_MS),
        })
        .onConflictDoNothing({ target: [idempotencyRecords.scope, idempotencyRecords.key] })
        .returning({ id: idempotencyRecords.id });

      if (inserted.length === 0) {
        const [existing] = await tx
          .select()
          .from(idempotencyRecords)
          .where(and(eq(idempotencyRecords.scope, args.scope), eq(idempotencyRecords.key, args.key)))
          .limit(1);
        if (!existing) throw conflict("IDEMPOTENCY_KEY_REUSED", "Please retry the request.");
        if (existing.requestHash !== requestHash || existing.method !== args.method || existing.route !== args.route) {
          throw conflict("IDEMPOTENCY_KEY_REUSED", "This Idempotency-Key was already used with a different request.");
        }
        if (existing.status !== "COMPLETED") throw conflict("IDEMPOTENCY_KEY_REUSED", "The original request is still being processed. Retry shortly.");
        return { replayed: true, status: existing.responseStatus ?? args.successStatus, body: existing.responseBody as T };
      }

      const body = await work(tx);
      await tx
        .update(idempotencyRecords)
        .set({ status: "COMPLETED", responseStatus: args.successStatus, responseBody: body as unknown })
        .where(and(eq(idempotencyRecords.scope, args.scope), eq(idempotencyRecords.key, args.key)));
      return { replayed: false, status: args.successStatus, body };
    });
  }

  /** Scheduled cleanup. */
  async purgeExpired(): Promise<number> {
    const rows = await this.db.delete(idempotencyRecords).where(lt(idempotencyRecords.expiresAt, new Date())).returning({ id: idempotencyRecords.id });
    return rows.length;
  }
}
