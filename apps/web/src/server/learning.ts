import { getContent } from "@baka/content/bundle";
import {
  attemptRequestSchema,
  type AttemptRequest,
  type AttemptResult,
  type CefrLevel,
  type Exercise,
  type Skill,
  SKILLS,
} from "@baka/contracts";
import {
  buildNotebook,
  computeMastery,
  ENGINE_RULES,
  gradeExercise,
  recommendNext,
  repeatedMistakesByType,
  type Activity,
  type AttemptView,
  type LessonSummary,
} from "@baka/domain";
import { attemptRepo } from "./repos/attempt-repo";
import { progressRepo, type ProgressRow } from "./repos/progress-repo";
import type { Services } from "./services";

const MAX_PAST_MS = 30 * 86_400_000;
const MAX_FUTURE_MS = 5 * 60_000;

/** The device clock is advisory: far-future times are clamped to now, very old ones are rejected to "now". */
export function clampOccurredAt(client: string | undefined, now: Date): Date {
  if (!client) return now;
  const t = new Date(client).getTime();
  if (!Number.isFinite(t)) return now;
  if (t > now.getTime() + MAX_FUTURE_MS) return now;
  if (t < now.getTime() - MAX_PAST_MS) return now;
  return new Date(t);
}

export function lessonStatus(p: ProgressRow | undefined) {
  return p ? p.status : ("not_started" as const);
}

/** Learner's current CEFR level for recommendations: the highest level with content they are working on; A1 until placement exists. */
export const CURRENT_LEVEL: CefrLevel = "A1";

export async function listCurriculum(s: Services, userId: string) {
  const content = getContent();
  const progress = new Map((await progressRepo(s.db, userId).all()).map((p) => [p.lessonId, p]));
  return {
    contentVersion: content.version,
    modules: content.modules.map((m) => ({
      id: m.id,
      level: m.level,
      title: m.title,
      objectives: m.objectives,
      lessons: content.lessons
        .filter((l) => l.moduleId === m.id)
        .map((l) => {
          const p = progress.get(l.id);
          return {
            id: l.id,
            title: l.title,
            estMinutes: l.estMinutes,
            skills: l.skills,
            status: lessonStatus(p),
            blocksDone: p?.blocksDone ?? 0,
            totalBlocks: l.blocks.length,
          };
        }),
    })),
  };
}

export async function getLesson(s: Services, userId: string, lessonId: string) {
  const content = getContent();
  const lesson = content.lessonById.get(lessonId);
  if (!lesson) return null;
  const p = await progressRepo(s.db, userId).get(lessonId);
  // Exercises are learning material (answers included) so grading also works offline in the browser.
  return {
    lesson,
    contentVersion: content.version,
    progress: {
      status: lessonStatus(p ?? undefined),
      blocksDone: p?.blocksDone ?? 0,
      totalBlocks: lesson.blocks.length,
    },
  };
}

export async function advanceProgress(
  s: Services,
  userId: string,
  lessonId: string,
  blocksDone: number,
) {
  const content = getContent();
  const lesson = content.lessonById.get(lessonId);
  if (!lesson) return null;
  const row = await progressRepo(s.db, userId).advance(
    lessonId,
    Math.min(blocksDone, lesson.blocks.length),
    lesson.blocks.length,
    content.version,
    s.now(),
  );
  return { status: row.status, blocksDone: row.blocksDone, totalBlocks: lesson.blocks.length };
}

function resultFromExercise(exercise: Exercise, grade: ReturnType<typeof gradeExercise>) {
  return {
    correct: grade.correct,
    score: grade.score,
    expected: grade.expected,
    explanation: exercise.explanation,
    errorType: grade.errorType,
  };
}

/** Authoritative grading + idempotent storage of one attempt. The client's own grade is never trusted. */
export async function recordAttempt(
  s: Services,
  userId: string,
  req: AttemptRequest,
): Promise<AttemptResult> {
  const content = getContent();
  const found = content.exerciseById.get(req.exerciseId);
  if (!found || found.lesson.id !== req.lessonId) {
    return { clientEventId: req.clientEventId, status: "rejected", reason: "unknown exercise" };
  }
  const grade = gradeExercise(found.exercise, req.response);
  const repo = attemptRepo(s.db, userId);
  const status = await repo.record({
    exerciseId: found.exercise.id,
    lessonId: found.lesson.id,
    contentVersion: content.version,
    skill: found.exercise.skill,
    level: found.exercise.level,
    correct: grade.correct,
    score: grade.score,
    errorType: grade.errorType,
    response: req.response ?? null,
    timeMs: req.timeMs ?? null,
    clientEventId: req.clientEventId,
    occurredAt: clampOccurredAt(req.occurredAt, s.now()),
  });
  if (status === "duplicate") {
    // Report the grade that was stored the first time, never a re-grade against possibly newer content.
    const stored = await repo.findByEvent(req.clientEventId);
    if (stored && stored.exerciseId === found.exercise.id) {
      return {
        clientEventId: req.clientEventId,
        status: "duplicate",
        correct: stored.correct,
        score: stored.score,
        expected: grade.expected,
        explanation: found.exercise.explanation,
        errorType: stored.errorType,
      };
    }
    return {
      clientEventId: req.clientEventId,
      status: "rejected",
      reason: "event id already used for a different exercise",
    };
  }
  return {
    clientEventId: req.clientEventId,
    status: "applied",
    ...resultFromExercise(found.exercise, grade),
  };
}

async function attemptViews(
  s: Services,
  userId: string,
): Promise<(AttemptView & { skill: string; level: string; score: number })[]> {
  const rows = await attemptRepo(s.db, userId).recent(1000);
  return rows.map((r) => ({
    exerciseId: r.exerciseId,
    lessonId: r.lessonId,
    errorType: r.errorType,
    correct: r.correct,
    occurredAt: r.occurredAt,
    response: r.response,
    skill: r.skill,
    level: r.level,
    score: r.score,
  }));
}

export async function getSkills(s: Services, userId: string) {
  const views = await attemptViews(s, userId);
  const now = s.now();
  return SKILLS.map((skill) => {
    const m = computeMastery(
      views
        .filter((v) => v.skill === skill)
        .map((v) => ({ score: v.score, level: v.level as CefrLevel, occurredAt: v.occurredAt })),
      now,
    );
    return { skill, mastery: Math.round(m.mastery * 1000) / 1000, attempts: m.n };
  });
}

export async function getMistakes(s: Services, userId: string) {
  const content = getContent();
  const entries = buildNotebook(await attemptViews(s, userId));
  return entries.flatMap((e) => {
    const ex = content.exerciseById.get(e.exerciseId);
    if (!ex) return []; // exercise removed from content; hide rather than invent
    return [
      {
        exerciseId: e.exerciseId,
        lessonId: e.lessonId,
        lessonTitle: ex.lesson.title,
        prompt: "prompt" in ex.exercise ? ex.exercise.prompt : "",
        errorType: e.errorType,
        wrongCount: e.wrongCount,
        lastWrongAt: e.lastWrongAt.toISOString(),
        lastResponse: e.lastResponse,
        correction: gradeExercise(ex.exercise, undefined).expected,
        explanation: ex.exercise.explanation,
        resolved: e.resolved,
      },
    ];
  });
}

const REASON_TEXT = (code: string): string => {
  if (code.startsWith("REPEATED_MISTAKE:"))
    return `You keep missing "${code.split(":")[1]?.replace(/_/g, " ")}" exercises, so practise them now.`;
  if (code.startsWith("LOW_MASTERY:"))
    return `Your ${code.split(":")[1]} score is your weakest, so this lesson targets it.`;
  if (code === "NEXT_IN_SEQUENCE") return "This is the next lesson in your course.";
  if (code === "LEVEL_COMPLETE") return "You finished every lesson available at this level.";
  return "No lessons are available yet.";
};

export async function recommend(s: Services, userId: string) {
  const content = getContent();
  const progress = new Map((await progressRepo(s.db, userId).all()).map((p) => [p.lessonId, p]));
  const views = await attemptViews(s, userId);
  const now = s.now();
  const skills = Object.fromEntries(
    SKILLS.map((skill) => {
      const m = computeMastery(
        views
          .filter((v) => v.skill === skill)
          .map((v) => ({ score: v.score, level: v.level as CefrLevel, occurredAt: v.occurredAt })),
        now,
      );
      return [skill, { mastery: m.mastery, n: m.n }];
    }),
  ) as Record<Skill, { mastery: number; n: number }>;
  const lessons: LessonSummary[] = content.lessons.map((l) => ({
    id: l.id,
    level: l.level,
    moduleOrder: content.moduleOrder.get(l.moduleId) ?? 0,
    position: l.position,
    skills: l.skills,
    estMinutes: l.estMinutes,
    completed: progress.get(l.id)?.status === "completed",
  }));
  const rec = recommendNext({
    now,
    level: CURRENT_LEVEL,
    mastery: skills,
    repeatedMistakes: repeatedMistakesByType(views, now, ENGINE_RULES.repeatedMistakeWindowDays),
    lessons,
  });
  const describe = (a: Activity) =>
    a.type === "lesson"
      ? {
          type: "lesson" as const,
          lessonId: a.lessonId,
          title: content.lessonById.get(a.lessonId)?.title ?? a.lessonId,
          estMinutes: a.estMinutes,
        }
      : a.type === "practice"
        ? { type: "practice" as const, errorType: a.errorType, estMinutes: a.estMinutes }
        : { type: a.type };
  return {
    activity: describe(rec.activity),
    reasonCodes: rec.reasonCodes,
    reasons: rec.reasonCodes.map(REASON_TEXT),
    alternatives: rec.alternatives.map(describe),
  };
}

export { attemptRequestSchema };
