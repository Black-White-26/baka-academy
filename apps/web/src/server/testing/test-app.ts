import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import type { Database } from "../db/client";
import * as schema from "../db/schema";
import { createServices, type Services } from "../services";

const MIGRATIONS = fileURLToPath(new URL("../../../../../drizzle", import.meta.url));
export const TEST_ORIGIN = "http://app.test";
export const TEST_PASSWORD = "correct horse battery staple";

export async function createTestDb(): Promise<Database> {
  const client = new PGlite();
  for (const f of readdirSync(MIGRATIONS)
    .filter((n) => n.endsWith(".sql"))
    .sort()) {
    for (const stmt of readFileSync(join(MIGRATIONS, f), "utf8").split(
      "--> statement-breakpoint",
    )) {
      if (stmt.trim()) await client.exec(stmt);
    }
  }
  return drizzle(client, { schema }) as unknown as Database;
}

export async function createTestApp(
  opts: {
    registrationEnabled?: boolean;
    rateLimitEnabled?: boolean;
    appUrl?: string;
    secureCookies?: boolean;
  } = {},
): Promise<Services> {
  return createServices({
    db: await createTestDb(),
    secret: "test-secret-0123456789-0123456789-abcdef",
    appUrl: opts.appUrl ?? TEST_ORIGIN,
    registrationEnabled: opts.registrationEnabled ?? true,
    rateLimitEnabled: opts.rateLimitEnabled ?? false,
    secureCookies: opts.secureCookies ?? false,
    logLevel: "error",
  });
}

export function cookiesFrom(res: Response): string {
  return res.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .filter((c): c is string => !!c && !c.endsWith("="))
    .join("; ");
}

export interface CallOptions {
  cookie?: string;
  json?: unknown;
  headers?: Record<string, string>;
  origin?: string | null;
}

export function makeRequest(
  services: Services,
  method: string,
  path: string,
  o: CallOptions = {},
): Request {
  const headers: Record<string, string> = { ...(o.headers ?? {}) };
  if (o.cookie) headers["cookie"] = o.cookie;
  if (o.origin !== null) headers["origin"] = o.origin ?? services.appUrl;
  if (o.json !== undefined) headers["content-type"] = "application/json";
  return new Request(`${services.appUrl}${path}`, {
    method,
    headers,
    ...(o.json !== undefined ? { body: JSON.stringify(o.json) } : {}),
  });
}

export async function authCall(
  services: Services,
  method: string,
  path: string,
  o: CallOptions = {},
) {
  return services.auth.handler(makeRequest(services, method, `/api/auth${path}`, o));
}

export async function signUp(
  services: Services,
  who: { email: string; name: string; password?: string },
  headers: Record<string, string> = {},
): Promise<{ cookie: string; userId: string; res: Response }> {
  const res = await authCall(services, "POST", "/sign-up/email", {
    json: { email: who.email, name: who.name, password: who.password ?? TEST_PASSWORD },
    headers,
  });
  const body = (await res
    .clone()
    .json()
    .catch(() => ({}))) as { user?: { id: string } };
  return { cookie: cookiesFrom(res), userId: body.user?.id ?? "", res };
}

export async function signIn(
  services: Services,
  email: string,
  password: string,
  headers: Record<string, string> = {},
) {
  return authCall(services, "POST", "/sign-in/email", { json: { email, password }, headers });
}
