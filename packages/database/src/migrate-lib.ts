import { migrate } from "drizzle-orm/postgres-js/migrator";
import { createDatabase } from "./client";
import path from "node:path";

/** Applies pending migrations using a dedicated single connection (use the direct, non-pooled URL on Neon). */
export async function runMigrations(url: string): Promise<void> {
  const { db, close } = createDatabase(url, { max: 1 });
  try {
    await migrate(db, { migrationsFolder: path.resolve(__dirname, "../migrations") });
  } finally {
    await close();
  }
}
