import "server-only";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

/** Driver-agnostic handle: the Neon HTTP driver in production, PGlite in tests. */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

/** The only module (with repositories) allowed to construct a DB client. */
export function getDb(url: string): Database {
  return drizzle(neon(url), { schema }) as unknown as Database;
}

export async function pingDatabase(url: string): Promise<void> {
  await neon(url)`select 1`;
}
