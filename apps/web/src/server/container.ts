import "server-only";
import { getDb } from "./db/client";
import { getServerEnv } from "./env";
import { createServices, type Services } from "./services";

let cached: Services | undefined;

/** Builds the real service graph from the environment (Neon + Better Auth). Memoised per instance. */
export function getServices(): Services {
  if (cached) return cached;
  const env = getServerEnv();
  const missing = [
    env.DATABASE_URL ? null : "DATABASE_URL",
    env.BETTER_AUTH_SECRET ? null : "BETTER_AUTH_SECRET",
  ].filter(Boolean);
  if (missing.length)
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  cached = createServices({
    db: getDb(env.DATABASE_URL as string),
    secret: env.BETTER_AUTH_SECRET as string,
    appUrl: env.APP_URL,
    registrationEnabled: env.REGISTRATION_ENABLED === "true",
    logLevel: env.LOG_LEVEL,
  });
  return cached;
}
