import { pgTable, text, timestamp } from "drizzle-orm/pg-core";

/** Shared (non user-owned) table: records which content release was seeded (docs/04 section 5.2). */
export const contentRelease = pgTable("content_release", {
  version: text("version").primaryKey(),
  contentHash: text("content_hash").notNull(),
  appliedAt: timestamp("applied_at", { withTimezone: true }).notNull().defaultNow(),
});
