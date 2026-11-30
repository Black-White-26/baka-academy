import { z } from "zod";
import { CEFR_LEVELS, SKILLS } from "./cefr";

/** Exercise types shipped in Sprint 2 (listening, dictation and matching arrive with US-036). */
export const EXERCISE_TYPES = ["mcq", "gap_fill", "typed", "reorder"] as const;
export type ExerciseType = (typeof EXERCISE_TYPES)[number];

const id = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]*$/, "lowercase letters, digits and dashes only")
  .max(80);
const text = z.string().trim().min(1).max(500);

const base = {
  id,
  skill: z.enum(SKILLS),
  level: z.enum(CEFR_LEVELS),
  /** Groups mistakes for the notebook and the engine (e.g. "be_agreement"). */
  errorType: z
    .string()
    .regex(/^[a-z0-9_]+$/)
    .max(60),
  /** Stored explanation shown after a wrong answer (no AI needed). */
  explanation: text,
  hint: text.optional(),
};

export const mcqExerciseSchema = z
  .object({
    ...base,
    type: z.literal("mcq"),
    prompt: text,
    options: z.array(text).min(2).max(6),
    correctIndex: z.number().int().min(0),
  })
  .refine((e) => e.correctIndex < e.options.length, {
    path: ["correctIndex"],
    message: "correctIndex is outside options",
  })
  .refine((e) => new Set(e.options.map((o) => o.toLowerCase())).size === e.options.length, {
    path: ["options"],
    message: "options must be distinct",
  });

export const gapFillExerciseSchema = z
  .object({
    ...base,
    type: z.literal("gap_fill"),
    /** Gaps are written as three underscores: "I ___ from Spain." */
    prompt: text,
    /** One list of accepted answers per gap, in order. */
    answers: z.array(z.array(text).min(1)).min(1).max(6),
  })
  .refine((e) => (e.prompt.match(/___/g) ?? []).length === e.answers.length, {
    path: ["answers"],
    message: "number of ___ gaps in prompt must equal number of answer lists",
  });

export const typedExerciseSchema = z.object({
  ...base,
  type: z.literal("typed"),
  prompt: text,
  accepted: z.array(text).min(1).max(20),
});

export const reorderExerciseSchema = z
  .object({
    ...base,
    type: z.literal("reorder"),
    prompt: text,
    /** Tokens as shown to the learner (shuffled). */
    tokens: z.array(text).min(2).max(12),
    /** Correct order; must be a permutation of `tokens`. */
    solution: z.array(text).min(2).max(12),
  })
  .refine((e) => [...e.tokens].sort().join("\u0000") === [...e.solution].sort().join("\u0000"), {
    path: ["tokens"],
    message: "tokens must be a permutation of solution",
  });

export const exerciseSchema = z.union([
  mcqExerciseSchema,
  gapFillExerciseSchema,
  typedExerciseSchema,
  reorderExerciseSchema,
]);
export type Exercise = z.infer<typeof exerciseSchema>;

/** Learner responses, one shape per exercise type. */
export const responseSchemas = {
  mcq: z.object({ choice: z.number().int() }).strict(),
  gap_fill: z.object({ answers: z.array(z.string().max(200)).max(6) }).strict(),
  typed: z.object({ answer: z.string().max(500) }).strict(),
  reorder: z.object({ order: z.array(z.string().max(100)).max(12) }).strict(),
} as const;
export type ExerciseResponse =
  | z.infer<(typeof responseSchemas)["mcq"]>
  | z.infer<(typeof responseSchemas)["gap_fill"]>
  | z.infer<(typeof responseSchemas)["typed"]>
  | z.infer<(typeof responseSchemas)["reorder"]>;
