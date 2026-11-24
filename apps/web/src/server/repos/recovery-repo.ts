import { and, eq, isNull } from "drizzle-orm";
import type { Database } from "../db/client";
import { recoveryCode } from "../db/schema";

/** Owner-scoped recovery-code storage. `consume` is also used by the unauthenticated recovery flow,
 *  where the owner id is resolved from the e-mail address first. */
export function recoveryRepo(db: Database, userId: string) {
  return {
    /** Regeneration invalidates every previous code atomically from the user's point of view. */
    async replaceAll(hashes: string[]): Promise<void> {
      await db.delete(recoveryCode).where(eq(recoveryCode.userId, userId));
      await db
        .insert(recoveryCode)
        .values(hashes.map((codeHash) => ({ id: crypto.randomUUID(), userId, codeHash })));
    },

    /** Single-use: true only for the first successful call with a valid unused hash. */
    async consume(codeHash: string): Promise<boolean> {
      const rows = await db
        .update(recoveryCode)
        .set({ usedAt: new Date() })
        .where(
          and(
            eq(recoveryCode.userId, userId),
            eq(recoveryCode.codeHash, codeHash),
            isNull(recoveryCode.usedAt),
          ),
        )
        .returning({ id: recoveryCode.id });
      return rows.length === 1;
    },

    async countUnused(): Promise<number> {
      const rows = await db
        .select({ id: recoveryCode.id })
        .from(recoveryCode)
        .where(and(eq(recoveryCode.userId, userId), isNull(recoveryCode.usedAt)));
      return rows.length;
    },
  };
}
