import type { MistakeSummary } from "./engine";

/** The minimum an attempt needs to expose for notebook and engine calculations. */
export interface AttemptView {
  exerciseId: string;
  lessonId: string;
  errorType: string | null;
  correct: boolean;
  occurredAt: Date;
  response: unknown;
}

export interface NotebookEntry {
  exerciseId: string;
  lessonId: string;
  errorType: string;
  /** Number of wrong attempts in the supplied history. */
  wrongCount: number;
  lastWrongAt: Date;
  lastResponse: unknown;
  /** Resolved after the learner answers it correctly twice in a row (most recent attempts). */
  resolved: boolean;
}

/**
 * Mistake notebook derived purely from attempt history (no second table to keep in sync).
 * Newest unresolved mistakes first; resolved ones follow.
 */
export function buildNotebook(attempts: readonly AttemptView[]): NotebookEntry[] {
  const byExercise = new Map<string, AttemptView[]>();
  for (const a of attempts) {
    const list = byExercise.get(a.exerciseId) ?? [];
    list.push(a);
    byExercise.set(a.exerciseId, list);
  }
  const entries: NotebookEntry[] = [];
  for (const [exerciseId, list] of byExercise) {
    const sorted = [...list].sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());
    const wrong = sorted.filter((a) => !a.correct);
    const lastWrong = wrong[0];
    if (!lastWrong) continue;
    const lastTwoCorrect = sorted.length >= 2 && sorted.slice(0, 2).every((a) => a.correct);
    entries.push({
      exerciseId,
      lessonId: lastWrong.lessonId,
      errorType: lastWrong.errorType ?? "unknown",
      wrongCount: wrong.length,
      lastWrongAt: lastWrong.occurredAt,
      lastResponse: lastWrong.response,
      resolved: lastTwoCorrect,
    });
  }
  return entries.sort(
    (a, b) =>
      Number(a.resolved) - Number(b.resolved) ||
      b.lastWrongAt.getTime() - a.lastWrongAt.getTime() ||
      a.exerciseId.localeCompare(b.exerciseId),
  );
}

/** Wrong attempts grouped by error type inside a time window: the engine's repeated-mistake input. */
export function repeatedMistakesByType(
  attempts: readonly AttemptView[],
  now: Date,
  windowDays: number,
): MistakeSummary[] {
  const cutoff = now.getTime() - windowDays * 86_400_000;
  const groups = new Map<string, MistakeSummary>();
  for (const a of attempts) {
    if (
      a.correct ||
      !a.errorType ||
      a.errorType === "invalid_response" ||
      a.occurredAt.getTime() < cutoff
    )
      continue;
    const g = groups.get(a.errorType);
    if (g) {
      g.count += 1;
      if (a.occurredAt > g.lastSeenAt) g.lastSeenAt = a.occurredAt;
    } else {
      groups.set(a.errorType, { errorType: a.errorType, count: 1, lastSeenAt: a.occurredAt });
    }
  }
  return [...groups.values()];
}
