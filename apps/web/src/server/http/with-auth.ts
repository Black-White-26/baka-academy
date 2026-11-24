import type { ZodType } from "zod";
import { createLogger, type Logger } from "../logger";
import { getRequestId, problemResponse } from "../request";
import type { Services } from "../services";

const MUTATING = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export interface AuthedContext {
  userId: string;
  requestId: string;
  request: Request;
  services: Services;
  log: Logger;
}

/** CSRF defence in depth on top of SameSite=Lax: mutating cookie-authenticated calls must be same-origin. */
export function isAllowedOrigin(request: Request, appUrl: string): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const allowed = new Set([new URL(request.url).origin, new URL(appUrl).origin]);
  return allowed.has(origin);
}

/**
 * The single entry point for user-owned routes: authenticates, checks origin, derives `userId` from the
 * session (never from the request), and converts failures to problem+json.
 */
export function withAuth(services: Services, handler: (ctx: AuthedContext) => Promise<Response>) {
  return async (request: Request): Promise<Response> => {
    const requestId = getRequestId(request);
    const log = createLogger(services.logLevel).child({
      requestId,
      route: new URL(request.url).pathname,
      method: request.method,
    });
    try {
      const session = await services.auth.api.getSession({ headers: request.headers });
      if (!session) return problemResponse({ status: 401, code: "UNAUTHENTICATED", requestId });
      if (MUTATING.has(request.method) && !isAllowedOrigin(request, services.appUrl)) {
        log.warn("cross-origin mutation rejected");
        return problemResponse({
          status: 403,
          code: "FORBIDDEN",
          requestId,
          detail: "Cross-origin request rejected.",
        });
      }
      return await handler({ userId: session.user.id, requestId, request, services, log });
    } catch (error) {
      log.error("unhandled route error", { error });
      return problemResponse({ status: 500, code: "INTERNAL", requestId });
    }
  };
}

/** Validates a JSON body with a shared Zod contract; returns a ready 422 response on failure. */
export async function readJson<T>(
  request: Request,
  schema: ZodType<T>,
  requestId: string,
): Promise<{ ok: true; data: T } | { ok: false; response: Response }> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return {
      ok: false,
      response: problemResponse({
        status: 422,
        code: "VALIDATION_FAILED",
        requestId,
        detail: "Body must be valid JSON.",
      }),
    };
  }
  const parsed = schema.safeParse(raw);
  if (parsed.success) return { ok: true, data: parsed.data };
  return {
    ok: false,
    response: problemResponse({
      status: 422,
      code: "VALIDATION_FAILED",
      requestId,
      errors: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    }),
  };
}
