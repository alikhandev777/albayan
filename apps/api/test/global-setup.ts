import { runMigrations } from "@albayan/database";
import { TEST_DATABASE_URL } from "./helpers/env";

/** Applies migrations to a clean-or-existing TEST database once per run (also proves migrations apply). */
export default async function setup(): Promise<void> {
  await runMigrations(TEST_DATABASE_URL);
}
