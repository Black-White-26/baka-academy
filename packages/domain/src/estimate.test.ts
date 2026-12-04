import { describe, expect, it } from "vitest";
import type { CefrLevel, Skill } from "@baka/contracts";
import { combineSkills, ESTIMATE_LABEL, type SkillEvidence } from "./estimate";

const ev = (skill: Skill, level: CefrLevel, confidence = 0.8, verified = true): SkillEvidence => ({
  skill,
  level,
  confidence,
  verified,
});
const all = (levels: CefrLevel[], conf = 0.85, unverified: Skill[] = []): SkillEvidence[] =>
  (["grammar", "vocabulary", "reading", "listening", "writing", "speaking"] as Skill[]).map(
    (s, i) => ev(s, levels[i] as CefrLevel, conf, !unverified.includes(s)),
  );

describe("overall CEFR estimate (TC-032)", () => {
  it("returns null with no evidence and always labels results as estimates", () => {
    expect(combineSkills([])).toBeNull();
    expect(combineSkills(all(["B1", "B1", "B1", "B1", "B1", "B1"]))?.label).toBe(ESTIMATE_LABEL);
  });

  it("uses the median of the skills", () => {
    expect(combineSkills(all(["A2", "B1", "B1", "B1", "B1", "B2"]))?.level).toBe("B1");
    expect(combineSkills(all(["A1", "A1", "A2", "A2", "A2", "A2"]))?.level).toBe("A2");
  });

  it("caps the overall level at the weakest skill plus one band", () => {
    const r = combineSkills(all(["A1", "C1", "C1", "C1", "C1", "C1"])); // median C1, weakest A1 -> max A2
    expect(r?.level).toBe("A2");
    expect(r?.reasons).toContain("CAPPED_BY_WEAKEST_SKILL");
  });

  it("gives self-assessed skills half weight, so they move the result less", () => {
    const strictlyVerified = combineSkills([
      ev("grammar", "A2"),
      ev("vocabulary", "A2"),
      ev("reading", "A2"),
      ev("listening", "A2"),
    ]);
    expect(strictlyVerified?.level).toBe("A2");
    // two strong self-assessed skills (total weight 1) cannot outvote four verified A2 skills (weight 4)
    const withSelf = combineSkills([
      ev("grammar", "A2"),
      ev("vocabulary", "A2"),
      ev("reading", "A2"),
      ev("listening", "A2"),
      ev("writing", "B2", 0.9, false),
      ev("speaking", "B2", 0.9, false),
    ]);
    expect(withSelf?.level).toBe("A2");
    expect(withSelf?.reasons).toContain("INCLUDES_SELF_ASSESSED_SKILLS");
  });

  it("lowers confidence when skills are self-assessed, missing or in disagreement", () => {
    const full = combineSkills(all(["B1", "B1", "B1", "B1", "B1", "B1"], 0.9))?.confidence ?? 0;
    const selfWriting =
      combineSkills(all(["B1", "B1", "B1", "B1", "B1", "B1"], 0.9, ["writing", "speaking"]))
        ?.confidence ?? 0;
    const missing =
      combineSkills(all(["B1", "B1", "B1", "B1", "B1", "B1"], 0.9).slice(0, 4))?.confidence ?? 0;
    const fewer = combineSkills(all(["B1", "B1", "B1", "B1", "B1", "B1"], 0.9).slice(0, 2));
    const disagree = combineSkills(all(["A1", "B1", "B1", "B1", "B1", "C1"], 0.9))?.confidence ?? 0;
    expect(selfWriting).toBeLessThan(full);
    expect(missing).toBeLessThan(full);
    expect(fewer?.confidence).toBeLessThanOrEqual(0.5);
    expect(fewer?.reasons).toContain("FEW_SKILLS_ASSESSED");
    expect(disagree).toBeLessThan(full);
  });

  it("marks low-confidence estimates provisional", () => {
    expect(combineSkills(all(["B1", "B1", "B1", "B1", "B1", "B1"], 0.9))?.provisional).toBe(false);
    expect(combineSkills(all(["B1", "B1", "B1", "B1", "B1", "B1"], 0.4))?.provisional).toBe(true);
  });

  it("is independent of input order and keeps the last entry per skill", () => {
    const list = all(["A2", "B1", "B1", "B2", "A2", "B1"]);
    expect(combineSkills([...list].reverse())).toEqual(combineSkills(list));
    expect(combineSkills([ev("grammar", "A1"), ev("grammar", "C2")])?.level).toBe("C2");
  });
});
