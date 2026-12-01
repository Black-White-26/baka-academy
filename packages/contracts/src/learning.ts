import { z } from "zod";

const eventId = z
  .string()
  .regex(/^[A-Za-z0-9_-]{8,64}$/, "8-64 letters, digits, dashes or underscores");
const contentId = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]*$/)
  .max(80);

/** One answer submitted by the learner. `clientEventId` makes retries and offline replays idempotent. */
export const attemptRequestSchema = z
  .object({
    clientEventId: eventId,
    exerciseId: contentId,
    lessonId: contentId,
    response: z.unknown(),
    timeMs: z.number().int().min(0).max(3_600_000).optional(),
    /** Device clock; advisory only (the server clamps it). */
    occurredAt: z.iso.datetime().optional(),
  })
  .strict();
export type AttemptRequest = z.infer<typeof attemptRequestSchema>;

export const attemptResultSchema = z.object({
  clientEventId: eventId,
  status: z.enum(["applied", "duplicate", "rejected"]),
  correct: z.boolean().optional(),
  score: z.number().optional(),
  expected: z.string().optional(),
  explanation: z.string().optional(),
  errorType: z.string().nullable().optional(),
  reason: z.string().optional(),
});
export type AttemptResult = z.infer<typeof attemptResultSchema>;

/** Versioned envelope for batch sync; additional event types arrive in later sprints. */
export const syncEventsRequestSchema = z
  .object({
    events: z
      .array(
        z
          .object({
            clientEventId: eventId,
            type: z.literal("exercise_attempt"),
            schemaVersion: z.literal(1),
            occurredAt: z.iso.datetime().optional(),
            payload: z
              .object({
                exerciseId: contentId,
                lessonId: contentId,
                response: z.unknown(),
                timeMs: z.number().int().min(0).max(3_600_000).optional(),
              })
              .strict(),
          })
          .strict(),
      )
      .min(1)
      .max(50),
  })
  .strict();
export type SyncEventsRequest = z.infer<typeof syncEventsRequestSchema>;

export const lessonProgressPutSchema = z
  .object({ blocksDone: z.number().int().min(0).max(200) })
  .strict();
