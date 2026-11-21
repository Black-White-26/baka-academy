import "server-only";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

/** The only module (with repositories, from Sprint 1) allowed to construct a DB client. */
export function getDb(url: string) {
  return drizzle(neon(url), { schema });
}

export type Database = ReturnType<typeof getDb>;

export async function pingDatabase(url: string): Promise<void> {
  await neon(url)`select 1`;
}
