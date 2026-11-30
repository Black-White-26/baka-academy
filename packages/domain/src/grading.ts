import { responseSchemas, type Exercise } from "@baka/contracts";

export interface GradeResult {
  correct: boolean;
  /** 0..1; partial credit for multi-part exercises. */
  score: number;
  /** Groups the mistake in the notebook; null when correct. */
  errorType: string | null;
  /** Human-readable expected answer for the feedback panel. */
  expected: string;
}

/**
 * Canonical comparison form: Unicode-normalised, typographic quotes straightened, whitespace collapsed,
 * case-folded, trailing sentence punctuation removed. Internal apostrophes are kept ("don't" != "dont").
 */
export function normalizeAnswer(input: string): string {
  return input
    .normalize("NFKC")
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .replace(/[.!?,;:]+$/u, "")
    .trim();
}

const wrong = (expected: string, errorType: string): GradeResult => ({
  correct: false,
  score: 0,
  errorType,
  expected,
});
const right = (expected: string): GradeResult => ({
  correct: true,
  score: 1,
  errorType: null,
  expected,
});

/**
 * Deterministic, offline grader (no network, no AI). The server re-grades every attempt with this same
 * function, so the client's grade is advisory only (docs/05-api.md).
 */
export function gradeExercise(exercise: Exercise, response: unknown): GradeResult {
  switch (exercise.type) {
    case "mcq": {
      const parsed = responseSchemas.mcq.safeParse(response);
      const expected = exercise.options[exercise.correctIndex] ?? "";
      if (!parsed.success) return wrong(expected, "invalid_response");
      return parsed.data.choice === exercise.correctIndex
        ? right(expected)
        : wrong(expected, exercise.errorType);
    }
    case "typed": {
      const parsed = responseSchemas.typed.safeParse(response);
      const expected = exercise.accepted[0] ?? "";
      if (!parsed.success) return wrong(expected, "invalid_response");
      const given = normalizeAnswer(parsed.data.answer);
      const ok = exercise.accepted.some((a) => normalizeAnswer(a) === given);
      return ok ? right(expected) : wrong(expected, exercise.errorType);
    }
    case "gap_fill": {
      const parsed = responseSchemas.gap_fill.safeParse(response);
      const expected = exercise.answers.map((a) => a[0] ?? "").join(" / ");
      if (!parsed.success || parsed.data.answers.length !== exercise.answers.length) {
        return wrong(expected, "invalid_response");
      }
      const given = parsed.data.answers;
      const hits = exercise.answers.filter((accepted, i) =>
        accepted.some((a) => normalizeAnswer(a) === normalizeAnswer(given[i] ?? "")),
      ).length;
      const score = hits / exercise.answers.length;
      return score === 1
        ? right(expected)
        : { correct: false, score, errorType: exercise.errorType, expected };
    }
    case "reorder": {
      const parsed = responseSchemas.reorder.safeParse(response);
      const expected = exercise.solution.join(" ");
      if (!parsed.success || parsed.data.order.length !== exercise.solution.length) {
        return wrong(expected, "invalid_response");
      }
      const order = parsed.data.order;
      const hits = exercise.solution.filter(
        (tok, i) => normalizeAnswer(tok) === normalizeAnswer(order[i] ?? ""),
      ).length;
      const score = hits / exercise.solution.length;
      return score === 1
        ? right(expected)
        : { correct: false, score, errorType: exercise.errorType, expected };
    }
  }
}

/** A response that is correct for the exercise (used to prove curated content is solvable). */
export function solutionResponse(exercise: Exercise): unknown {
  switch (exercise.type) {
    case "mcq":
      return { choice: exercise.correctIndex };
    case "typed":
      return { answer: exercise.accepted[0] };
    case "gap_fill":
      return { answers: exercise.answers.map((a) => a[0] ?? "") };
    case "reorder":
      return { order: [...exercise.solution] };
  }
}
