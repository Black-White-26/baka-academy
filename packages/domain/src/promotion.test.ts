import { describe, expect, it } from "vitest";
import type { CefrLevel, Skill } from "@baka/contracts";
import { evaluatePromotion, initialLevel, weekKey, type AssessmentRecord } from "./promotion";

const TZ = "Europe/Paris";
let n = 0;
const a = (
  iso: string,
  level: CefrLevel,
  confidence = 0.8,
  skills: Partial<Record<Skill, CefrLevel>> = {},
  kind: AssessmentRecord["kind"] = "weekly",
): AssessmentRecord => ({
  id: `as-${++n}`,
  at: new Date(iso),
  kind,
  overall: { level, confidence },
  skills,
});

describe("week keys", () => {
  it("uses ISO weeks (Monday start) in the learner's zone", () => {
    expect(weekKey(new Date("2026-11-30T10:00:00Z"), "UTC")).toBe("2026-W49"); // Monday
    expect(weekKey(new Date("2026-12-06T10:00:00Z"), "UTC")).toBe("2026-W49"); // Sunday, same week
    expect(weekKey(new Date("2026-12-07T10:00:00Z"), "UTC")).toBe("2026-W50");
    expect(weekKey(new Date("2027-01-01T10:00:00Z"), "UTC")).toBe("2026-W53"); // ISO year boundary
  });
  it("a Sunday-night moment belongs to the next week in an earlier-time-zone ahead of UTC", () => {
    const t = new Date("2026-12-06T23:30:00Z");
    expect(weekKey(t, "UTC")).toBe("2026-W49");
    expect(weekKey(t, "Asia/Tokyo")).toBe("2026-W50");
  });
});

describe("promotion rules (TC-031, TC-033)", () => {
  it("never changes the level from a single assessment, however good", () => {
    const r = evaluatePromotion({
      official: "A1",
      timeZone: TZ,
      assessments: [a("2026-11-02T10:00:00Z", "C2", 0.99)],
    });
    expect(r.decision).toBe("hold");
    expect(r.reasons).toEqual(["NEEDS_SECOND_ASSESSMENT"]);
    expect(r.to).toBeUndefined();
  });

  it("two assessments in the SAME week do not count as independent", () => {
    const r = evaluatePromotion({
      official: "A1",
      timeZone: TZ,
      assessments: [a("2026-11-02T10:00:00Z", "A2"), a("2026-11-04T10:00:00Z", "A2")],
    });
    expect(r.decision).toBe("hold");
    expect(r.reasons).toEqual(["SAME_WEEK"]);
  });

  it("promotes one level after two confident assessments in different weeks", () => {
    const first = a("2026-11-02T10:00:00Z", "A2", 0.8, { grammar: "A2", reading: "A2" });
    const second = a("2026-11-10T10:00:00Z", "A2", 0.75, { grammar: "A2", reading: "A2" });
    const r = evaluatePromotion({ official: "A1", timeZone: TZ, assessments: [second, first] });
    expect(r).toMatchObject({
      decision: "promote",
      to: "A2",
      reasons: ["TWO_ASSESSMENTS_CONFIRM"],
    });
    expect(r.evidence.sort()).toEqual([first.id, second.id].sort());
  });

  it("only ever moves one level, even when the evidence is far above", () => {
    const r = evaluatePromotion({
      official: "A1",
      timeZone: TZ,
      assessments: [a("2026-11-02T10:00:00Z", "C1", 0.9), a("2026-11-12T10:00:00Z", "C1", 0.9)],
    });
    expect(r).toMatchObject({ decision: "promote", to: "A2" });
  });

  it("holds when either supporting assessment is not confident enough (0.7)", () => {
    const r = evaluatePromotion({
      official: "B1",
      timeZone: TZ,
      assessments: [a("2026-11-02T10:00:00Z", "B2", 0.9), a("2026-11-12T10:00:00Z", "B2", 0.69)],
    });
    expect(r).toMatchObject({ decision: "hold", reasons: ["LOW_CONFIDENCE"] });
  });

  it("weakest-skill rule: no skill may be more than one band below the target", () => {
    const r = evaluatePromotion({
      official: "A2",
      timeZone: TZ,
      assessments: [
        a("2026-11-02T10:00:00Z", "B1", 0.8),
        a("2026-11-12T10:00:00Z", "B1", 0.8, { grammar: "B1", listening: "A1", speaking: "A2" }),
      ],
    });
    expect(r).toMatchObject({ decision: "hold", reasons: ["WEAK_SKILL:listening"] });
    const ok = evaluatePromotion({
      official: "A2",
      timeZone: TZ,
      assessments: [
        a("2026-11-02T10:00:00Z", "B1", 0.8),
        a("2026-11-12T10:00:00Z", "B1", 0.8, { grammar: "B1", listening: "A2" }),
      ],
    });
    expect(ok.decision).toBe("promote"); // A2 is exactly one band below B1: allowed
  });

  it("holds when the most recent assessment no longer supports the promotion", () => {
    const r = evaluatePromotion({
      official: "A2",
      timeZone: TZ,
      assessments: [
        a("2026-11-02T10:00:00Z", "B1"),
        a("2026-11-10T10:00:00Z", "B1"),
        a("2026-11-20T10:00:00Z", "A2"),
      ],
    });
    expect(r).toMatchObject({ decision: "hold", reasons: ["LATEST_BELOW_TARGET"] });
  });

  it("does nothing at the top level and with no assessments", () => {
    expect(
      evaluatePromotion({
        official: "C2",
        timeZone: TZ,
        assessments: [a("2026-11-02T10:00:00Z", "C2"), a("2026-11-12T10:00:00Z", "C2")],
      }).decision,
    ).toBe("hold");
    expect(evaluatePromotion({ official: "A1", timeZone: TZ, assessments: [] })).toMatchObject({
      decision: "hold",
      reasons: ["NO_ASSESSMENTS"],
    });
  });

  it("suggests reviewing the level (never silently demoting) after two low assessments in different weeks", () => {
    const low = [a("2026-11-02T10:00:00Z", "A1", 0.8), a("2026-11-12T10:00:00Z", "A1", 0.8)];
    expect(evaluatePromotion({ official: "A2", timeZone: TZ, assessments: low })).toMatchObject({
      decision: "review",
      to: "A1",
    });
    expect(
      evaluatePromotion({
        official: "A2",
        timeZone: TZ,
        assessments: [low[0] as AssessmentRecord],
      }),
    ).toMatchObject({ decision: "hold", reasons: ["NEEDS_SECOND_ASSESSMENT"] });
  });

  it("is independent of input order and uses the learner's time zone for 'different weeks'", () => {
    const sundayNight = a("2026-12-06T23:30:00Z", "B1", 0.8); // Sunday UTC, Monday in Tokyo
    const mondayMorning = a("2026-12-07T09:00:00Z", "B1", 0.8); // Monday
    const input = { official: "A2" as CefrLevel, assessments: [sundayNight, mondayMorning] };
    expect(evaluatePromotion({ ...input, timeZone: "UTC" }).decision).toBe("promote"); // different ISO weeks in UTC (W49 vs W50)
    expect(evaluatePromotion({ ...input, timeZone: "Asia/Tokyo" }).decision).toBe("hold"); // both Monday W50 in Tokyo
    expect(
      evaluatePromotion({
        ...input,
        assessments: [...input.assessments].reverse(),
        timeZone: "UTC",
      }),
    ).toEqual(evaluatePromotion({ ...input, timeZone: "UTC" }));
  });

  it("the placement result is provisional unless confident", () => {
    expect(initialLevel({ level: "A2", confidence: 0.9 })).toEqual({
      level: "A2",
      provisional: false,
    });
    expect(initialLevel({ level: "A2", confidence: 0.5 })).toEqual({
      level: "A2",
      provisional: true,
    });
  });
});
