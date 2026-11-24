import { z } from "zod";

/** RFC 9457 problem+json with stable application codes (see docs/05-api.md). */
export const PROBLEM_CODES = [
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "VALIDATION_FAILED",
  "CONFLICT_VERSION",
  "RATE_LIMITED",
  "AI_FREE_MODE",
  "AI_CONSENT_REQUIRED",
  "SYNC_REJECTED",
  "STATE_INVALID",
  "INTERNAL",
] as const;
export type ProblemCode = (typeof PROBLEM_CODES)[number];

export const problemSchema = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number().int().min(400).max(599),
  detail: z.string().optional(),
  code: z.enum(PROBLEM_CODES),
  requestId: z.string(),
  errors: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
});
export type Problem = z.infer<typeof problemSchema>;
