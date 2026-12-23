/** Drizzle wraps driver errors in `DrizzleQueryError` with the original as `cause`; unwrap to the Postgres error. */
export type PgError = Error & { code: string; constraint_name?: string; table_name?: string; detail?: string };

export function asPgError(err: unknown): PgError | null {
  let cur: unknown = err;
  for (let i = 0; i < 4 && cur; i++) {
    if (typeof cur === "object" && cur !== null && "code" in cur && typeof (cur as { code: unknown }).code === "string") {
      const code = (cur as { code: string }).code;
      if (/^[0-9A-Z]{5}$/.test(code)) return cur as PgError;
    }
    cur = (cur as { cause?: unknown }).cause;
  }
  return null;
}

export const PG = {
  UNIQUE_VIOLATION: "23505",
  FOREIGN_KEY_VIOLATION: "23503",
  CHECK_VIOLATION: "23514",
  NOT_NULL_VIOLATION: "23502",
  SERIALIZATION_FAILURE: "40001",
  DEADLOCK: "40P01",
} as const;

export function isUniqueViolation(err: unknown, constraint?: string): boolean {
  const pg = asPgError(err);
  return !!pg && pg.code === PG.UNIQUE_VIOLATION && (!constraint || pg.constraint_name === constraint);
}
