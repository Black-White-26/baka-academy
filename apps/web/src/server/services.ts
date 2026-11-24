import type { LogLevel } from "./logger";
import { createAuth, type Auth } from "./auth";
import type { Database } from "./db/client";

export interface Services {
  db: Database;
  auth: Auth;
  appUrl: string;
  secret: string;
  registrationEnabled: boolean;
  logLevel: LogLevel;
  now: () => Date;
}

/** Pure factory (no environment access) so tests can build the whole stack on PGlite. */
export function createServices(opts: {
  db: Database;
  secret: string;
  appUrl: string;
  registrationEnabled: boolean;
  logLevel?: LogLevel;
  rateLimitEnabled?: boolean;
  secureCookies?: boolean;
  now?: () => Date;
}): Services {
  return {
    db: opts.db,
    secret: opts.secret,
    appUrl: opts.appUrl,
    registrationEnabled: opts.registrationEnabled,
    logLevel: opts.logLevel ?? "info",
    now: opts.now ?? (() => new Date()),
    auth: createAuth({
      db: opts.db,
      secret: opts.secret,
      baseURL: opts.appUrl,
      registrationEnabled: opts.registrationEnabled,
      ...(opts.rateLimitEnabled !== undefined ? { rateLimitEnabled: opts.rateLimitEnabled } : {}),
      ...(opts.secureCookies !== undefined ? { secureCookies: opts.secureCookies } : {}),
    }),
  };
}
