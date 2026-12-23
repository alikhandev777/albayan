import { z } from "zod";
import { badRequest } from "./errors";

/** Admin tables: explicit pages. */
export const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

/** Feeds / history: opaque cursors. */
export const cursorQuerySchema = z.object({
  cursor: z.string().min(1).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(24),
});

export type PageResult<T> = { items: T[]; page: number; pageSize: number; total: number; totalPages: number };
export type CursorResult<T> = { items: T[]; nextCursor: string | null; hasMore: boolean };

export function pageResult<T>(items: T[], page: number, pageSize: number, total: number): PageResult<T> {
  return { items, page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

/** Keyset cursor: (sortValue, id). Opaque base64url JSON; always paired with a deterministic `ORDER BY sort, id`. */
export type KeysetCursor = { s: string; i: string };

export function encodeCursor(c: KeysetCursor): string {
  return Buffer.from(JSON.stringify(c), "utf8").toString("base64url");
}

export function decodeCursor(raw: string): KeysetCursor {
  try {
    const parsed: unknown = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    const c = z.object({ s: z.string().min(1).max(64), i: z.string().uuid() }).parse(parsed);
    return c;
  } catch {
    throw badRequest("BAD_REQUEST", "The pagination cursor is invalid.");
  }
}

/** Fetch limit+1 rows to learn `hasMore` without a COUNT. */
export function cursorResult<T>(rows: T[], limit: number, cursorOf: (row: T) => KeysetCursor): CursorResult<T> {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const last = items[items.length - 1];
  return { items, hasMore, nextCursor: hasMore && last ? encodeCursor(cursorOf(last)) : null };
}
