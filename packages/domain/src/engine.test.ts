import { describe, expect, it } from "vitest";
import { SKILLS, type Skill } from "@baka/contracts";
import { ENGINE_RULES, recommendNext, type EngineInput, type LessonSummary } from "./engine";

const now = new Date("2026-12-01T12:00:00Z");
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);

const lesson = (
  id: string,
  moduleOrder: number,
  position: number,
  skills: Skill[],
  completed = false,
  level: LessonSummary["level"] = "A1",
): LessonSummary => ({
  id,
  level,
  moduleOrder,
  position,
  skills,
  estMinutes: 15,
  completed,
});
const flat = (m: number, n = 0) =>
  Object.fromEntries(SKILLS.map((s) => [s, { mastery: m, n }])) as EngineInput["mastery"];

const base = (over: Partial<EngineInput> = {}): EngineInput => ({
  now,
  level: "A1",
  mastery: flat(0.5),
  repeatedMistakes: [],
  lessons: [
    lesson("l2", 1, 2, ["grammar"]),
    lesson("l1", 1, 1, ["vocabulary"], true),
    lesson("l3", 2, 1, ["reading"]),
  ],
  ...over,
});

describe("learning engine v1 (TC-025)", () => {
  it("recommends the next incomplete lesson in curriculum order with a reason", () => {
    const r = recommendNext(base());
    expect(r.activity).toEqual({ type: "lesson", lessonId: "l2", estMinutes: 15 });
    expect(r.reasonCodes).toEqual(["NEXT_IN_SEQUENCE"]);
  });

  it("prefers a lesson for the weakest skill when mastery is low with enough evidence", () => {
    const mastery = { ...flat(0.8, 10), reading: { mastery: 0.4, n: 8 } };
    const r = recommendNext(base({ mastery }));
    expect(r.activity).toMatchObject({ type: "lesson", lessonId: "l3" });
    expect(r.reasonCodes).toEqual(["LOW_MASTERY:reading"]);
    expect(r.alternatives).toEqual([{ type: "lesson", lessonId: "l2", estMinutes: 15 }]);
  });

  it("ignores low mastery without enough attempts (no overreaction to little data)", () => {
    const mastery = {
      ...flat(0.5),
      reading: { mastery: 0.1, n: ENGINE_RULES.lowMasteryMinAttempts - 1 },
    };
    expect(recommendNext(base({ mastery })).reasonCodes).toEqual(["NEXT_IN_SEQUENCE"]);
  });

  it("repeated mistakes take priority and name the error type", () => {
    const r = recommendNext(
      base({ repeatedMistakes: [{ errorType: "be_agreement", count: 4, lastSeenAt: daysAgo(2) }] }),
    );
    expect(r.activity).toEqual({
      type: "practice",
      errorType: "be_agreement",
      estMinutes: ENGINE_RULES.practiceMinutes,
    });
    expect(r.reasonCodes).toEqual(["REPEATED_MISTAKE:be_agreement"]);
    expect(r.alternatives.length).toBe(1);
  });

  it("ignores mistakes that are too few or too old", () => {
    expect(
      recommendNext(
        base({ repeatedMistakes: [{ errorType: "x", count: 2, lastSeenAt: daysAgo(1) }] }),
      ).reasonCodes,
    ).toEqual(["NEXT_IN_SEQUENCE"]);
    expect(
      recommendNext(
        base({ repeatedMistakes: [{ errorType: "x", count: 9, lastSeenAt: daysAgo(30) }] }),
      ).reasonCodes,
    ).toEqual(["NEXT_IN_SEQUENCE"]);
  });

  it("picks the most frequent mistake and breaks ties deterministically", () => {
    const mk = (errorType: string, count: number, d: number) => ({
      errorType,
      count,
      lastSeenAt: daysAgo(d),
    });
    expect(
      recommendNext(base({ repeatedMistakes: [mk("b", 3, 1), mk("a", 5, 9)] })).reasonCodes,
    ).toEqual(["REPEATED_MISTAKE:a"]);
    expect(
      recommendNext(base({ repeatedMistakes: [mk("b", 3, 1), mk("a", 3, 1)] })).reasonCodes,
    ).toEqual(["REPEATED_MISTAKE:a"]);
  });

  it("reports level complete when every lesson of the level is done, and no content otherwise", () => {
    const done = base({ lessons: [lesson("l1", 1, 1, ["grammar"], true)] });
    expect(recommendNext(done)).toMatchObject({
      activity: { type: "level_complete" },
      reasonCodes: ["LEVEL_COMPLETE"],
    });
    expect(recommendNext(base({ level: "B2" }))).toMatchObject({
      activity: { type: "none" },
      reasonCodes: ["NO_CONTENT"],
    });
  });

  it("is a pure function: input order does not change the answer and nothing is mutated", () => {
    const input = base();
    const frozen = JSON.stringify(input);
    const a = recommendNext(input);
    const b = recommendNext({ ...input, lessons: [...input.lessons].reverse() });
    expect(a).toEqual(b);
    expect(JSON.stringify(input)).toBe(frozen);
  });

  it("every recommendation carries at least one reason code (F-07 acceptance)", () => {
    const scenarios: EngineInput[] = [
      base(),
      base({ level: "B2" }),
      base({ lessons: [] }),
      base({ repeatedMistakes: [{ errorType: "t", count: 3, lastSeenAt: daysAgo(1) }] }),
      base({ mastery: { ...flat(0.9, 9), grammar: { mastery: 0.2, n: 9 } } }),
    ];
    for (const s of scenarios) expect(recommendNext(s).reasonCodes.length).toBeGreaterThan(0);
  });

  it("decides quickly (p95 budget 50 ms) on a large curriculum", () => {
    const lessons = Array.from({ length: 2000 }, (_, i) =>
      lesson(`l${i}`, Math.floor(i / 10), i % 10, [SKILLS[i % 6] as Skill], i < 1500),
    );
    const t0 = Date.now();
    for (let i = 0; i < 20; i++) recommendNext(base({ lessons }));
    expect((Date.now() - t0) / 20).toBeLessThan(50);
  });
});
