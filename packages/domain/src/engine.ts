import type { CefrLevel, Skill } from "@baka/contracts";
import { SKILLS } from "@baka/contracts";

export interface LessonSummary {
  id: string;
  level: CefrLevel;
  moduleOrder: number;
  position: number;
  skills: readonly Skill[];
  estMinutes: number;
  completed: boolean;
}

export interface MistakeSummary {
  errorType: string;
  count: number;
  lastSeenAt: Date;
}

export interface EngineInput {
  now: Date;
  level: CefrLevel;
  mastery: Readonly<Record<Skill, { mastery: number; n: number }>>;
  repeatedMistakes: readonly MistakeSummary[];
  lessons: readonly LessonSummary[];
}

export type ReasonCode =
  | `REPEATED_MISTAKE:${string}`
  | `LOW_MASTERY:${Skill}`
  | "NEXT_IN_SEQUENCE"
  | "LEVEL_COMPLETE"
  | "NO_CONTENT";

export type Activity =
  | { type: "lesson"; lessonId: string; estMinutes: number }
  | { type: "practice"; errorType: string; estMinutes: number }
  | { type: "level_complete" }
  | { type: "none" };

export interface Recommendation {
  activity: Activity;
  reasonCodes: ReasonCode[];
  alternatives: Activity[];
}

/** Tunable thresholds (documented in docs/03-architecture.md section 5). */
export const ENGINE_RULES = {
  repeatedMistakeMinCount: 3,
  repeatedMistakeWindowDays: 14,
  lowMasteryThreshold: 0.6,
  lowMasteryMinAttempts: 5,
  practiceMinutes: 10,
} as const;

const byCurriculumOrder = (a: LessonSummary, b: LessonSummary) =>
  a.moduleOrder - b.moduleOrder || a.position - b.position || a.id.localeCompare(b.id);

/**
 * Learning engine v1: level, skill mastery and repeated mistakes (attendance and time join in v1.1,
 * vocabulary retention in v2). Pure and deterministic: the same snapshot always yields the same
 * recommendation, and every recommendation carries machine-readable reasons (US-027, F-07).
 */
export function recommendNext(input: EngineInput): Recommendation {
  const open = input.lessons
    .filter((l) => l.level === input.level && !l.completed)
    .sort(byCurriculumOrder);
  const levelHasContent = input.lessons.some((l) => l.level === input.level);
  const alternatives: Activity[] = [];

  // 1. Repeated mistakes inside the window win: they are the clearest signal.
  const windowMs = ENGINE_RULES.repeatedMistakeWindowDays * 86_400_000;
  const repeated = input.repeatedMistakes
    .filter(
      (m) =>
        m.count >= ENGINE_RULES.repeatedMistakeMinCount &&
        input.now.getTime() - m.lastSeenAt.getTime() <= windowMs,
    )
    .sort(
      (a, b) =>
        b.count - a.count ||
        b.lastSeenAt.getTime() - a.lastSeenAt.getTime() ||
        a.errorType.localeCompare(b.errorType),
    );

  const nextLesson = open[0];
  const lessonActivity = (l: LessonSummary): Activity => ({
    type: "lesson",
    lessonId: l.id,
    estMinutes: l.estMinutes,
  });

  // Weakest skill with enough evidence, ties broken by skill order for determinism.
  const weak = SKILLS.map((s) => ({ skill: s, ...input.mastery[s] }))
    .filter(
      (s) =>
        s.n >= ENGINE_RULES.lowMasteryMinAttempts && s.mastery < ENGINE_RULES.lowMasteryThreshold,
    )
    .sort((a, b) => a.mastery - b.mastery || SKILLS.indexOf(a.skill) - SKILLS.indexOf(b.skill))[0];
  const weakLesson = weak ? open.find((l) => l.skills.includes(weak.skill)) : undefined;

  const top = repeated[0];
  if (top) {
    if (weakLesson) alternatives.push(lessonActivity(weakLesson));
    else if (nextLesson) alternatives.push(lessonActivity(nextLesson));
    return {
      activity: {
        type: "practice",
        errorType: top.errorType,
        estMinutes: ENGINE_RULES.practiceMinutes,
      },
      reasonCodes: [`REPEATED_MISTAKE:${top.errorType}`],
      alternatives,
    };
  }

  if (weak && weakLesson) {
    if (nextLesson && nextLesson.id !== weakLesson.id)
      alternatives.push(lessonActivity(nextLesson));
    return {
      activity: lessonActivity(weakLesson),
      reasonCodes: [`LOW_MASTERY:${weak.skill}`],
      alternatives,
    };
  }

  if (nextLesson) {
    return {
      activity: lessonActivity(nextLesson),
      reasonCodes: ["NEXT_IN_SEQUENCE"],
      alternatives,
    };
  }

  if (levelHasContent)
    return { activity: { type: "level_complete" }, reasonCodes: ["LEVEL_COMPLETE"], alternatives };
  return { activity: { type: "none" }, reasonCodes: ["NO_CONTENT"], alternatives };
}
