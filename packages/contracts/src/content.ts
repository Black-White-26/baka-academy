import { z } from "zod";
import { CEFR_LEVELS, SKILLS } from "./cefr";
import { exerciseSchema } from "./exercise";

const id = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]*$/)
  .max(80);

export const vocabularyEntrySchema = z.object({
  lemma: z.string().trim().min(1).max(60),
  pos: z.enum([
    "noun",
    "verb",
    "adjective",
    "adverb",
    "preposition",
    "pronoun",
    "phrase",
    "number",
  ]),
  meaning: z.string().trim().min(1).max(200),
  example: z.string().trim().min(1).max(300),
  /** Optional glosses per language code (schema-ready for bilingual explanations, Q1). */
  gloss: z.record(z.string().regex(/^[a-z]{2}$/), z.string().max(120)).optional(),
});

export const lessonBlockSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("explain"),
    title: z.string().trim().min(1).max(120),
    body: z.string().trim().min(1).max(2000),
  }),
  z.object({
    kind: z.literal("example"),
    items: z
      .array(
        z.object({ text: z.string().trim().min(1).max(300), note: z.string().max(300).optional() }),
      )
      .min(1)
      .max(8),
  }),
  z.object({ kind: z.literal("exercise"), exerciseId: id }),
]);
export type LessonBlock = z.infer<typeof lessonBlockSchema>;

export const lessonSchema = z
  .object({
    id,
    moduleId: id,
    position: z.number().int().min(1),
    title: z.string().trim().min(1).max(120),
    level: z.enum(CEFR_LEVELS),
    estMinutes: z.number().int().min(5).max(60),
    skills: z.array(z.enum(SKILLS)).min(1),
    objectives: z.array(z.string().trim().min(1).max(200)).min(1).max(6),
    blocks: z.array(lessonBlockSchema).min(2),
    exercises: z.array(exerciseSchema).min(1),
    vocabulary: z.array(vocabularyEntrySchema).max(40).default([]),
    /** Bump when the lesson changes; attempts record the version they were made against. */
    contentVersion: z.number().int().min(1),
    source: z.enum(["curated", "ai-draft"]),
    reviewStatus: z.enum(["unreviewed", "reviewed"]),
  })
  .superRefine((lesson, ctx) => {
    const ids = lesson.exercises.map((e) => e.id);
    const seen = new Set<string>();
    ids.forEach((exId, i) => {
      if (seen.has(exId))
        ctx.addIssue({
          code: "custom",
          path: ["exercises", i, "id"],
          message: `duplicate exercise id ${exId}`,
        });
      seen.add(exId);
    });
    lesson.blocks.forEach((b, i) => {
      if (b.kind === "exercise" && !seen.has(b.exerciseId)) {
        ctx.addIssue({
          code: "custom",
          path: ["blocks", i, "exerciseId"],
          message: `unknown exercise ${b.exerciseId}`,
        });
      }
    });
    const used = new Set(
      lesson.blocks.flatMap((b) => (b.kind === "exercise" ? [b.exerciseId] : [])),
    );
    ids.forEach((exId, i) => {
      if (!used.has(exId))
        ctx.addIssue({
          code: "custom",
          path: ["exercises", i, "id"],
          message: `exercise ${exId} is not placed in any block`,
        });
    });
  });
export type Lesson = z.infer<typeof lessonSchema>;

export const moduleSchema = z.object({
  id,
  level: z.enum(CEFR_LEVELS),
  position: z.number().int().min(1),
  title: z.string().trim().min(1).max(120),
  objectives: z.array(z.string().trim().min(1).max(200)).min(1).max(8),
});
export type ContentModule = z.infer<typeof moduleSchema>;
