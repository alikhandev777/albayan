import { integer, timestamp, uuid } from "drizzle-orm/pg-core";

export const id = () => uuid("id").primaryKey().defaultRandom();

export const createdAt = () => timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow();
export const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true, mode: "date" }).notNull().defaultNow();

/** Optimistic-concurrency counter. Every admin update must compare-and-increment it. */
export const version = () => integer("version").notNull().default(1);

export const tstz = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
