import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { count } from "drizzle-orm";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@baka/contracts";
import type { Database } from "./db/client";
import * as schema from "./db/schema";
import { profileRepo } from "./repos/profile-repo";
import { consumeRateLimit } from "./rate-limit";

export interface AuthOptions {
  db: Database;
  secret: string;
  baseURL: string;
  /** false = only the very first account may be created (owner setup, US-018). */
  registrationEnabled: boolean;
  trustedOrigins?: string[];
  secureCookies?: boolean;
  /** Better Auth disables its limiter outside production unless forced on. */
  rateLimitEnabled?: boolean;
}

export function createAuth(opts: AuthOptions) {
  const { db } = opts;
  return betterAuth({
    appName: "Baka English Academy",
    baseURL: opts.baseURL,
    secret: opts.secret,
    trustedOrigins: [opts.baseURL, ...(opts.trustedOrigins ?? [])],
    database: drizzleAdapter(db, { provider: "pg", schema, transaction: false }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: PASSWORD_MIN_LENGTH,
      maxPasswordLength: PASSWORD_MAX_LENGTH,
      autoSignIn: true,
      // No free e-mail provider is verified yet (ADR-004): recovery uses one-time codes instead.
      requireEmailVerification: false,
    },
    session: { expiresIn: 60 * 60 * 24 * 30, updateAge: 60 * 60 * 24 },
    advanced: {
      useSecureCookies: opts.secureCookies ?? opts.baseURL.startsWith("https://"),
      defaultCookieAttributes: { sameSite: "lax", httpOnly: true },
    },
    rateLimit: {
      enabled: opts.rateLimitEnabled ?? true,
      storage: "database",
      window: 60,
      max: 100,
      customRules: {
        "/sign-in/email": { window: 60, max: 10 },
        "/sign-up/email": { window: 3600, max: 10 },
      },
    },
    hooks: {
      // Per IP + identifier throttle on top of the per-IP rule (US-012).
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/sign-in/email") return;
        const email = typeof ctx.body?.email === "string" ? ctx.body.email.toLowerCase() : "";
        const ip = ctx.request?.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
        const r = await consumeRateLimit(db, `signin:${ip}:${email}`, {
          limit: 5,
          windowSeconds: 600,
        });
        if (!r.allowed) {
          throw new APIError("TOO_MANY_REQUESTS", {
            message: "Too many attempts. Try again later.",
          });
        }
      }),
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            if (!opts.registrationEnabled) {
              const [row] = await db.select({ n: count() }).from(schema.user);
              if ((row?.n ?? 0) > 0) {
                throw new APIError("FORBIDDEN", { message: "Registration is closed." });
              }
            }
            return { data: user };
          },
          after: async (user) => {
            await profileRepo(db, user.id).ensureDefault(user.name);
          },
        },
      },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;
