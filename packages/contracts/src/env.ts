import { z } from "zod";

/** Variables only the server may read. Never exposed to the client bundle. */
export const serverEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.url(),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
  /** Optional until the database is provisioned (US-003). */
  DATABASE_URL: z.string().min(1).optional(),
  /** Shared secret for the signed scheduler tick (US-009). >= 32 chars when set. */
  TICK_HMAC_SECRET: z.string().min(32).optional(),
  /** Session/cookie signing secret (Better Auth). >= 32 chars; required at runtime for auth. */
  BETTER_AUTH_SECRET: z.string().min(32).optional(),
  /** "false" locks registration once the owner exists (US-018). */
  REGISTRATION_ENABLED: z.enum(["true", "false"]).default("true"),
});
export type ServerEnv = z.infer<typeof serverEnvSchema>;

/** Variables safe for the browser (must be prefixed NEXT_PUBLIC_). */
export const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_NAME: z.string().default("Baka English Academy"),
});
export type PublicEnv = z.infer<typeof publicEnvSchema>;

/** Names that must never appear in a client bundle (checked by scripts/check-client-bundle.mjs). */
export const SERVER_ONLY_ENV_NAMES = Object.keys(serverEnvSchema.shape);
