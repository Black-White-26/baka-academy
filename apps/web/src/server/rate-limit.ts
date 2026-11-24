import { sql } from "drizzle-orm";
import type { Database } from "./db/client";
import { appRateLimit } from "./db/schema";

export interface RateLimitResult {
  allowed: boolean;
  count: number;
  retryAfterSeconds: number;
}

/**
 * Atomic fixed-window counter in the database (no paid Redis, US-012).
 * One statement: resets the window when it has expired, otherwise increments.
 */
export async function consumeRateLimit(
  db: Database,
  key: string,
  opts: { limit: number; windowSeconds: number; now?: Date },
): Promise<RateLimitResult> {
  const now = opts.now ?? new Date();
  const cutoff = new Date(now.getTime() - opts.windowSeconds * 1000);
  const expired = sql`${appRateLimit.windowStart} <= ${cutoff.toISOString()}::timestamptz`;
  const rows = await db
    .insert(appRateLimit)
    .values({ key, windowStart: now, count: 1 })
    .onConflictDoUpdate({
      target: appRateLimit.key,
      set: {
        windowStart: sql`case when ${expired} then ${now.toISOString()}::timestamptz else ${appRateLimit.windowStart} end`,
        count: sql`case when ${expired} then 1 else ${appRateLimit.count} + 1 end`,
      },
    })
    .returning({ count: appRateLimit.count, windowStart: appRateLimit.windowStart });
  const row = rows[0];
  const count = row?.count ?? 1;
  const start = row?.windowStart ?? now;
  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((start.getTime() + opts.windowSeconds * 1000 - now.getTime()) / 1000),
  );
  return { allowed: count <= opts.limit, count, retryAfterSeconds };
}
