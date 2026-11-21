import { getServerEnv } from "./env";
import { createLogger, type LogLevel } from "./logger";
import { getRequestId, jsonResponse, problemResponse } from "./request";
import { verifySignature } from "./hmac";

const seen = new Map<string, number>(); // best-effort replay cache; DB-backed in Sprint 4

export interface TickDeps {
  secret: string | undefined;
  nowSeconds: () => number;
  logLevel?: LogLevel;
}

/** Sprint 0 stub: authenticates the scheduler and returns the next due time. Real work lands in US-040/US-042. */
export function createTickHandler(deps: TickDeps) {
  return async function POST(request: Request): Promise<Response> {
    const requestId = getRequestId(request);
    const log = createLogger(deps.logLevel ?? "info").child({ requestId, route: "internal/tick" });
    if (!deps.secret) {
      log.error("tick secret not configured");
      return problemResponse({ status: 503, code: "INTERNAL", requestId });
    }
    const body = await request.text();
    const timestamp = request.headers.get("x-timestamp");
    const signature = request.headers.get("x-signature");
    const now = deps.nowSeconds();
    const result = verifySignature({
      secret: deps.secret,
      timestamp,
      signature,
      body,
      nowSeconds: now,
    });
    if (result !== "ok") {
      log.warn("tick rejected", { reason: result });
      return problemResponse({ status: 401, code: "UNAUTHENTICATED", requestId });
    }
    const replayKey = `${timestamp}.${signature}`;
    if (seen.has(replayKey)) {
      log.warn("tick replay rejected");
      return problemResponse({ status: 401, code: "UNAUTHENTICATED", requestId });
    }
    for (const [k, t] of seen) if (now - t > 300) seen.delete(k);
    seen.set(replayKey, now);
    // Nothing is scheduled yet, so the next forced (safety-net) tick is in 60 minutes.
    return jsonResponse({ nextDueAt: now + 3600, processed: 0 }, requestId);
  };
}

export const defaultTickDeps = (): TickDeps => {
  const env = getServerEnv();
  return {
    secret: env.TICK_HMAC_SECRET,
    nowSeconds: () => Math.floor(Date.now() / 1000),
    logLevel: env.LOG_LEVEL,
  };
};
