import { z } from "zod";

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;
export const RECOVERY_CODE_COUNT = 10;

export const recoveryCodesResponseSchema = z.object({
  codes: z.array(z.string()).length(RECOVERY_CODE_COUNT),
});
