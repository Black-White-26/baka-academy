import { z } from "zod";

export const healthResponseSchema = z.object({
  data: z.object({
    status: z.enum(["ok", "degraded"]),
    app: z.literal("ok"),
    database: z.enum(["ok", "unconfigured", "error"]),
    time: z.iso.datetime(),
  }),
  meta: z.object({ requestId: z.string() }),
});
export type HealthResponse = z.infer<typeof healthResponseSchema>;
