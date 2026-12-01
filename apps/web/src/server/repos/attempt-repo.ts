import { and, desc, eq } from "drizzle-orm";
import type { Database } from "../db/client";
import { exerciseAttempt } from "../db/schema";

type Row = typeof exerciseAttempt.$inferSelect;

export interface NewAttempt {
  exerciseId: string;
  lessonId: string;
  contentVersion: string;
  skill: string;
  level: string;
  correct: boolean;
  score: number;
  errorType: string | null;
  response: unknown;
  timeMs: number | null;
  clientEventId: string;
  occurredAt: Date;
}

/** Owner-scoped, append-only attempt storage; (user, clientEventId) uniqueness gives idempotency. */
export function attemptRepo(db: Database, userId: string) {
  const own = eq(exerciseAttempt.userId, userId);
  return {
    async record(a: NewAttempt): Promise<"applied" | "duplicate"> {
      const rows = await db
        .insert(exerciseAttempt)
        .values({ id: crypto.randomUUID(), userId, ...a })
        .onConflictDoNothing({ target: [exerciseAttempt.userId, exerciseAttempt.clientEventId] })
        .returning({ id: exerciseAttempt.id });
      return rows.length ? "applied" : "duplicate";
    },

    async findByEvent(clientEventId: string): Promise<Row | null> {
      const [row] = await db
        .select()
        .from(exerciseAttempt)
        .where(and(own, eq(exerciseAttempt.clientEventId, clientEventId)))
        .limit(1);
      return row ?? null;
    },

    /** Most recent attempts first; bounded so mastery/notebook queries stay cheap. */
    async recent(limit = 1000): Promise<Row[]> {
      return db
        .select()
        .from(exerciseAttempt)
        .where(own)
        .orderBy(desc(exerciseAttempt.occurredAt))
        .limit(limit);
    },
  };
}
