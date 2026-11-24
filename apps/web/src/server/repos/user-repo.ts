import { count, eq } from "drizzle-orm";
import type { Database } from "../db/client";
import { user } from "../db/schema";

/** Intentionally NOT owner-scoped: used before a session exists (setup state, e-mail lookup for recovery). */
export async function countUsers(db: Database): Promise<number> {
  const [row] = await db.select({ n: count() }).from(user);
  return row?.n ?? 0;
}

export async function findUserIdByEmail(db: Database, email: string): Promise<string | null> {
  const [row] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, email.trim().toLowerCase()))
    .limit(1);
  return row?.id ?? null;
}

export async function getUserBasics(
  db: Database,
  userId: string,
): Promise<{ id: string; email: string; name: string } | null> {
  const [row] = await db
    .select({ id: user.id, email: user.email, name: user.name })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  return row ?? null;
}
