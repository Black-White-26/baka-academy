import { describe, expect, it } from "vitest";
import { buildNotebook, repeatedMistakesByType, type AttemptView } from "./mistakes";

const now = new Date("2026-12-01T12:00:00Z");
const at = (minutesAgo: number) => new Date(now.getTime() - minutesAgo * 60_000);
const a = (
  exerciseId: string,
  correct: boolean,
  minutesAgo: number,
  errorType: string | null = "be_agreement",
): AttemptView => ({
  exerciseId,
  lessonId: "l1",
  errorType: correct ? null : errorType,
  correct,
  occurredAt: at(minutesAgo),
  response: { choice: correct ? 1 : 0 },
});

describe("mistake notebook derived from attempts (TC-023)", () => {
  it("creates an entry for a wrong answer with the last wrong response and count", () => {
    const n = buildNotebook([a("e1", false, 30), a("e1", false, 10)]);
    expect(n).toHaveLength(1);
    expect(n[0]).toMatchObject({
      exerciseId: "e1",
      wrongCount: 2,
      resolved: false,
      errorType: "be_agreement",
    });
    expect(n[0]?.lastWrongAt).toEqual(at(10));
  });
  it("ignores exercises that were never wrong", () => {
    expect(buildNotebook([a("e1", true, 5), a("e2", true, 4)])).toEqual([]);
  });
  it("resolves a mistake after two correct answers in a row, but one correct is not enough", () => {
    expect(buildNotebook([a("e1", false, 30), a("e1", true, 20)])[0]?.resolved).toBe(false);
    expect(
      buildNotebook([a("e1", false, 30), a("e1", true, 20), a("e1", true, 10)])[0]?.resolved,
    ).toBe(true);
    // a new mistake re-opens it
    expect(
      buildNotebook([
        a("e1", false, 40),
        a("e1", true, 30),
        a("e1", true, 20),
        a("e1", false, 5),
      ])[0]?.resolved,
    ).toBe(false);
  });
  it("lists unresolved first, newest first, deterministically", () => {
    const n = buildNotebook([
      a("old", false, 100),
      a("new", false, 5),
      a("done", false, 90),
      a("done", true, 80),
      a("done", true, 70),
    ]);
    expect(n.map((e) => e.exerciseId)).toEqual(["new", "old", "done"]);
  });
  it("is independent of input order", () => {
    const list = [a("e1", false, 30), a("e1", true, 20), a("e2", false, 10)];
    expect(buildNotebook(list)).toEqual(buildNotebook([...list].reverse()));
  });
});

describe("repeated mistakes for the engine", () => {
  it("counts wrong attempts per error type inside the window only", () => {
    const list = [
      a("e1", false, 10),
      a("e2", false, 20),
      a("e3", false, 60 * 24 * 20, "be_agreement"),
      a("e4", false, 5, "word_order"),
      a("e5", true, 1),
    ];
    const r = repeatedMistakesByType(list, now, 14);
    expect(r.find((m) => m.errorType === "be_agreement")?.count).toBe(2);
    expect(r.find((m) => m.errorType === "word_order")?.count).toBe(1);
  });
  it("ignores malformed submissions so they cannot trigger practice recommendations", () => {
    const list = [
      a("e1", false, 1, "invalid_response"),
      a("e2", false, 1, "invalid_response"),
      a("e3", false, 1, "invalid_response"),
    ];
    expect(repeatedMistakesByType(list, now, 14)).toEqual([]);
  });
});
