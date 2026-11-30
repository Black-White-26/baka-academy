import { describe, expect, it } from "vitest";
import type { Exercise } from "@baka/contracts";
import { gradeExercise, normalizeAnswer, solutionResponse } from "./grading";

const common = {
  skill: "grammar",
  level: "A1",
  errorType: "be_agreement",
  explanation: "Use am/is/are.",
} as const;

const mcq: Exercise = {
  ...common,
  id: "mcq-1",
  type: "mcq",
  prompt: "She ___ a teacher.",
  options: ["am", "is", "are"],
  correctIndex: 1,
};
const typed: Exercise = {
  ...common,
  id: "typed-1",
  type: "typed",
  prompt: "Full form of I'm",
  accepted: ["I am"],
};
const gaps: Exercise = {
  ...common,
  id: "gap-1",
  type: "gap_fill",
  prompt: "I ___ from Spain. You ___ my friend.",
  answers: [["am"], ["are"]],
};
const order: Exercise = {
  ...common,
  id: "ord-1",
  type: "reorder",
  prompt: "Build the sentence",
  tokens: ["name", "My", "Anna", "is"],
  solution: ["My", "name", "is", "Anna"],
};

describe("normalizeAnswer", () => {
  it("folds case, whitespace, typographic quotes and trailing punctuation", () => {
    expect(normalizeAnswer("  I\u2019m   Fine!  ")).toBe("i'm fine");
    expect(normalizeAnswer("Hello,")).toBe("hello");
    expect(normalizeAnswer("DON\u2019T")).toBe("don't");
  });
  it("keeps meaningful internal punctuation (don't is not dont)", () => {
    expect(normalizeAnswer("don't")).not.toBe(normalizeAnswer("dont"));
  });
  it("is idempotent for many generated inputs", () => {
    const pieces = ["A", " b", "\u2019", "!", "  ", "c.", "É", "\t", "?"];
    for (let i = 0; i < 300; i++) {
      const s = Array.from(
        { length: (i % 7) + 1 },
        (_, k) => pieces[(i * 7 + k * 3) % pieces.length],
      ).join("");
      expect(normalizeAnswer(normalizeAnswer(s))).toBe(normalizeAnswer(s));
    }
  });
});

describe("gradeExercise (TC-021)", () => {
  it("mcq: right, wrong, malformed", () => {
    expect(gradeExercise(mcq, { choice: 1 })).toMatchObject({
      correct: true,
      score: 1,
      errorType: null,
      expected: "is",
    });
    expect(gradeExercise(mcq, { choice: 0 })).toMatchObject({
      correct: false,
      score: 0,
      errorType: "be_agreement",
    });
    expect(gradeExercise(mcq, { choice: "1" })).toMatchObject({
      correct: false,
      errorType: "invalid_response",
    });
    expect(gradeExercise(mcq, { choice: 1, extra: true })).toMatchObject({
      correct: false,
      errorType: "invalid_response",
    });
    expect(gradeExercise(mcq, null)).toMatchObject({
      correct: false,
      errorType: "invalid_response",
    });
  });

  it("typed: accepts case, spacing and punctuation variants, rejects others", () => {
    for (const a of ["I am", "i am", "  I   AM ", "I am."])
      expect(gradeExercise(typed, { answer: a }).correct).toBe(true);
    for (const a of ["I'm", "I is", "", "am I"])
      expect(gradeExercise(typed, { answer: a }).correct).toBe(false);
  });

  it("typed: every accepted variant counts (e.g. UK/US spellings)", () => {
    const colour: Exercise = {
      ...common,
      id: "typed-2",
      type: "typed",
      prompt: "Write the word for red, blue, green",
      accepted: ["colour", "color"],
    };
    expect(gradeExercise(colour, { answer: "Colour" }).correct).toBe(true);
    expect(gradeExercise(colour, { answer: "color" }).correct).toBe(true);
    expect(gradeExercise(colour, { answer: "colr" }).correct).toBe(false);
  });

  it("gap_fill: partial credit per gap and exact-count check", () => {
    expect(gradeExercise(gaps, { answers: ["am", "are"] })).toMatchObject({
      correct: true,
      score: 1,
    });
    expect(gradeExercise(gaps, { answers: ["am", "is"] })).toMatchObject({
      correct: false,
      score: 0.5,
      errorType: "be_agreement",
    });
    expect(gradeExercise(gaps, { answers: ["am"] })).toMatchObject({
      correct: false,
      errorType: "invalid_response",
    });
  });

  it("reorder: exact order wins, partial credit for correct positions", () => {
    expect(gradeExercise(order, { order: ["My", "name", "is", "Anna"] }).correct).toBe(true);
    expect(gradeExercise(order, { order: ["my", "NAME", "is", "anna"] }).correct).toBe(true);
    const part = gradeExercise(order, { order: ["My", "name", "Anna", "is"] });
    expect(part).toMatchObject({ correct: false, score: 0.5 });
    expect(gradeExercise(order, { order: ["My"] })).toMatchObject({
      errorType: "invalid_response",
    });
  });

  it("is deterministic: the same input always yields the same grade", () => {
    for (const ex of [mcq, typed, gaps, order]) {
      const r = solutionResponse(ex);
      const first = gradeExercise(ex, r);
      for (let i = 0; i < 50; i++) expect(gradeExercise(ex, r)).toEqual(first);
      expect(first.correct).toBe(true);
    }
  });

  it("never throws on hostile input", () => {
    for (const bad of [
      undefined,
      null,
      1,
      "x",
      [],
      {},
      { answer: { nested: 1 } },
      { answers: "x" },
      { order: [1, 2] },
    ]) {
      for (const ex of [mcq, typed, gaps, order])
        expect(() => gradeExercise(ex, bad)).not.toThrow();
    }
  });
});
