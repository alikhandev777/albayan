import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/schema/index.ts",
  out: "./migrations",
  dialect: "postgresql",
  dbCredentials: {
    // Migrations use the direct (non-pooled) connection when one is provided (Neon).
    url: process.env.DATABASE_URL_DIRECT || process.env.DATABASE_URL || "postgres://albayan@127.0.0.1:54329/albayan_dev",
  },
  strict: true,
  verbose: true,
});
