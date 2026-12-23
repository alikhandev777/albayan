import { runMigrations } from "./migrate-lib";

const url = process.env.DATABASE_URL_DIRECT || process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL (or DATABASE_URL_DIRECT) is required to run migrations.");
  process.exit(1);
}

runMigrations(url).then(
  () => console.log("Migrations applied."),
  (err) => {
    console.error("Migration failed:", err);
    process.exit(1);
  },
);
