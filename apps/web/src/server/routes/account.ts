import { eq } from "drizzle-orm";
import { recoveryCodesResponseSchema, recoveryRequestSchema } from "@baka/contracts";
import { jsonResponse, getRequestId, problemResponse } from "../request";
import { session as sessionTable } from "../db/schema";
import { readJson, withAuth } from "../http/with-auth";
import { consumeRateLimit } from "../rate-limit";
import { generateRecoveryCodes, hashRecoveryCode } from "../recovery-codes";
import { recoveryRepo } from "../repos/recovery-repo";
import { findUserIdByEmail } from "../repos/user-repo";
import type { Services } from "../services";

function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

const tooMany = (requestId: string, retryAfter: number) =>
  problemResponse({
    status: 429,
    code: "RATE_LIMITED",
    requestId,
    headers: { "retry-after": String(retryAfter) },
  });

export function createRecoveryCodesRoutes(s: Services) {
  return {
    /** Generates 10 codes, shown once; regenerating invalidates every previous code. */
    POST: withAuth(s, async ({ userId, requestId }) => {
      const limit = await consumeRateLimit(s.db, `recovery-gen:${userId}`, {
        limit: 5,
        windowSeconds: 3600,
      });
      if (!limit.allowed) return tooMany(requestId, limit.retryAfterSeconds);
      const codes = generateRecoveryCodes();
      await recoveryRepo(s.db, userId).replaceAll(codes.map((c) => hashRecoveryCode(s.secret, c)));
      return jsonResponse(recoveryCodesResponseSchema.parse({ codes }), requestId);
    }),
  };
}

export function createRecoveryRoutes(s: Services) {
  return {
    /** Public. Generic failure for unknown e-mail or wrong/used code (no account enumeration). */
    POST: async (request: Request): Promise<Response> => {
      const requestId = getRequestId(request);
      const body = await readJson(request, recoveryRequestSchema, requestId);
      if (!body.ok) return body.response;
      const { email, code, newPassword } = body.data;
      const ip = clientIp(request);
      for (const [key, limit] of [
        [`recovery:ip:${ip}`, 20],
        [`recovery:${ip}:${email.toLowerCase()}`, 5],
      ] as const) {
        const r = await consumeRateLimit(s.db, key, { limit, windowSeconds: 3600 });
        if (!r.allowed) return tooMany(requestId, r.retryAfterSeconds);
      }
      const generic = () =>
        problemResponse({
          status: 401,
          code: "UNAUTHENTICATED",
          requestId,
          detail: "Invalid e-mail or recovery code.",
        });
      const userId = await findUserIdByEmail(s.db, email);
      if (!userId) return generic();
      const ok = await recoveryRepo(s.db, userId).consume(hashRecoveryCode(s.secret, code));
      if (!ok) return generic();
      const ctx = await s.auth.$context;
      await ctx.internalAdapter.updatePassword(userId, await ctx.password.hash(newPassword));
      await s.db.delete(sessionTable).where(eq(sessionTable.userId, userId)); // sign out everywhere
      return new Response(null, { status: 204, headers: { "x-request-id": requestId } });
    },
  };
}
