import { z } from "zod";

export const TEACHER_IDS = ["baka", "milo", "arthur", "viktor"] as const;
export const ENGLISH_VARIANTS = ["en-GB", "en-US"] as const;
export const CORRECTION_TIMINGS = ["immediate", "after_sentence", "after_conversation"] as const;
export const GOAL_FOCUS = ["work", "travel", "study", "exams", "conversation", "fun"] as const;
export const CEFR = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;

/** True when the runtime knows this IANA zone (works in Node and browsers). */
export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return tz.length > 0 && tz.length <= 64;
  } catch {
    return false;
  }
}

export const timeZoneSchema = z.string().refine(isValidTimeZone, "Unknown IANA time zone");

export const availabilitySlotSchema = z.object({
  weekday: z.number().int().min(1).max(7),
  start: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "HH:MM"),
  minutes: z.number().int().min(10).max(240),
});

export const goalsSchema = z.object({
  focus: z.array(z.enum(GOAL_FOCUS)).max(6),
  targetLevel: z.enum(CEFR).optional(),
  note: z.string().max(280).optional(),
});

/** Business-rule bounds from docs/01-prd.md BR-01. */
export const profileFieldsSchema = z.object({
  displayName: z.string().trim().min(1).max(60),
  timezone: timeZoneSchema,
  englishVariant: z.enum(ENGLISH_VARIANTS),
  uiLanguage: z.string().regex(/^[a-z]{2}(-[A-Z]{2})?$/),
  goals: goalsSchema,
  weeklyAvailability: z.array(availabilitySlotSchema).max(21),
  defaultTeacher: z.enum(TEACHER_IDS),
  correctionIntensity: z.number().int().min(0).max(3),
  humourLevel: z.number().int().min(0).max(3),
  speakingSpeed: z.number().min(0.5).max(1.5),
  correctionTiming: z.enum(CORRECTION_TIMINGS),
  reminderLeadMin: z.number().int().min(0).max(120),
  graceMin: z.number().int().min(0).max(30),
  minCompletionPct: z.number().int().min(50).max(100),
  checkInRequired: z.boolean(),
  transcriptRetentionDays: z.number().int().min(1).max(3650).nullable(),
});

export const PROFILE_DEFAULTS = {
  displayName: "Learner",
  timezone: "UTC",
  englishVariant: "en-GB",
  uiLanguage: "en",
  goals: { focus: [] },
  weeklyAvailability: [],
  defaultTeacher: "baka",
  correctionIntensity: 2,
  humourLevel: 2,
  speakingSpeed: 1,
  correctionTiming: "after_sentence",
  reminderLeadMin: 15,
  graceMin: 10,
  minCompletionPct: 70,
  checkInRequired: true,
  transcriptRetentionDays: 90,
} as const satisfies z.input<typeof profileFieldsSchema>;

export const onboardingStateSchema = z.object({
  step: z.number().int().min(0).max(4),
  privacyAcknowledged: z.boolean(),
});
export type OnboardingState = z.infer<typeof onboardingStateSchema>;

export const profileSchema = profileFieldsSchema.extend({
  version: z.number().int().min(1),
  onboarding: onboardingStateSchema,
  onboardingCompleted: z.boolean(),
});
export type Profile = z.infer<typeof profileSchema>;

/** PATCH body: unknown keys (e.g. userId) are rejected; version is mandatory (optimistic concurrency). */
export const profilePatchSchema = profileFieldsSchema
  .partial()
  .extend({ version: z.number().int().min(1) })
  .strict();
export type ProfilePatch = z.infer<typeof profilePatchSchema>;

export const onboardingPutSchema = onboardingStateSchema.partial().strict();

export const recoveryRequestSchema = z
  .object({
    email: z.email().max(254),
    code: z.string().trim().min(8).max(32),
    newPassword: z.string().min(12).max(128),
  })
  .strict();
