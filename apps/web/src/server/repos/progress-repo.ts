import { eq, sql } from "drizzle-orm";
import type { Database } from "../db/client";
import { lessonProgress } from "../db/schema";

export interface ProgressRow {
  lessonId: string;
  status: "in_progress" | "completed";
  blocksDone: number;
  completedAt: Date | null;
}

const toRow = (r: typeof lessonProgress.$inferSelect): ProgressRow => ({
  lessonId: r.lessonId,
  status: r.status === "completed" ? "completed" : "in_progress",
  blocksDone: r.blocksDone,
  completedAt: r.completedAt,
});

export function progressRepo(db: Database, userId: string) {
  const own = eq(lessonProgress.userId, userId);
  return {
    async all(): Promise<ProgressRow[]> {
      return (await db.select().from(lessonProgress).where(own)).map(toRow);
    },

    async get(lessonId: string): Promise<ProgressRow | null> {
      const rows = await this.all();
      return rows.find((r) => r.lessonId === lessonId) ?? null;
    },

    /** Monotonic and idempotent: progress never moves backwards, completion is set once. */
    async advance(
      lessonId: string,
      blocksDone: number,
      totalBlocks: number,
      contentVersion: string,
      now: Date,
    ): Promise<ProgressRow> {
      const done = sql`greatest(${lessonProgress.blocksDone}, ${blocksDone}::int)`;
      const initial = blocksDone >= totalBlocks;
      const [row] = await db
        .insert(lessonProgress)
        .values({
          userId,
          lessonId,
          status: initial ? "completed" : "in_progress",
          blocksDone,
          contentVersion,
          completedAt: initial ? now : null,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [lessonProgress.userId, lessonProgress.lessonId],
          set: {
            blocksDone: done,
            status: sql`case when ${done} >= ${totalBlocks}::int then 'completed' else 'in_progress' end`,
            contentVersion,
            completedAt: sql`case when ${done} >= ${totalBlocks}::int then coalesce(${lessonProgress.completedAt}, ${now.toISOString()}::timestamptz) else ${lessonProgress.completedAt} end`,
            updatedAt: now,
          },
        })
        .returning();
      if (!row) throw new Error("progress upsert returned no row");
      return toRow(row);
    },
  };
}
