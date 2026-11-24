import type { ProblemCode } from "@baka/contracts";

const REQUEST_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

/** Reuses a well-formed inbound id (e.g. from the platform), otherwise mints one. */
export function getRequestId(request: Request): string {
  const inbound = request.headers.get("x-request-id");
  return inbound && REQUEST_ID_PATTERN.test(inbound) ? inbound : crypto.randomUUID();
}

export function jsonResponse(data: unknown, requestId: string, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  headers.set("content-type", "application/json");
  headers.set("x-request-id", requestId);
  headers.set("cache-control", "no-store");
  return new Response(JSON.stringify({ data, meta: { requestId } }), { ...init, headers });
}

const TITLES: Record<ProblemCode, string> = {
  UNAUTHENTICATED: "Authentication required",
  FORBIDDEN: "Forbidden",
  NOT_FOUND: "Not found",
  VALIDATION_FAILED: "Validation failed",
  CONFLICT_VERSION: "Version conflict",
  RATE_LIMITED: "Too many requests",
  AI_FREE_MODE: "AI unavailable",
  AI_CONSENT_REQUIRED: "Consent required",
  SYNC_REJECTED: "Sync rejected",
  STATE_INVALID: "Invalid state",
  INTERNAL: "Internal error",
};

export function problemResponse(opts: {
  status: number;
  code: ProblemCode;
  requestId: string;
  detail?: string;
  errors?: { path: string; message: string }[];
  headers?: Record<string, string>;
}): Response {
  const body = {
    type: `https://baka.academy/errors/${opts.code.toLowerCase().replace(/_/g, "-")}`,
    title: TITLES[opts.code],
    status: opts.status,
    code: opts.code,
    requestId: opts.requestId,
    ...(opts.detail ? { detail: opts.detail } : {}),
    ...(opts.errors ? { errors: opts.errors } : {}),
  };
  return new Response(JSON.stringify(body), {
    status: opts.status,
    headers: {
      "content-type": "application/problem+json",
      "x-request-id": opts.requestId,
      "cache-control": "no-store",
      ...opts.headers,
    },
  });
}
