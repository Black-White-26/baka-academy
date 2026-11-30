import { describe, expect, it } from "vitest";
import { computeMastery, difficultyWeight, type AttemptRecord } from "./mastery";

const now = new Date("2026-12-01T12:00:00Z");
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);
const at = (score: number, d = 0, level: AttemptRecord["level"] = "A1"): AttemptRecord => ({
  score,
  level,
  occurredAt: daysAgo(d),
});

describe("mastery (TC-024)", () => {
  it("starts at the prior with no evidence", () => {
    expect(computeMastery([], now)).toEqual({ mastery: 0.5, n: 0, evidence: 0 });
  });
  it("moves toward the observed accuracy as evidence grows", () => {
    const good = computeMastery(
      Array.from({ length: 20 }, () => at(1)),
      now,
    );
    const bad = computeMastery(
      Array.from({ length: 20 }, () => at(0)),
      now,
    );
    expect(good.mastery).toBeGreaterThan(0.9);
    expect(bad.mastery).toBeLessThan(0.1);
  });
  it("weights recent attempts more (half-life)", () => {
    const recentGood = computeMastery([at(0, 30), at(1, 0)], now).mastery;
    const recentBad = computeMastery([at(1, 30), at(0, 0)], now).mastery;
    expect(recentGood).toBeGreaterThan(recentBad);
  });
  it("counts harder exercises slightly more", () => {
    expect(difficultyWeight("C2")).toBeGreaterThan(difficultyWeight("A1"));
    const hardRight = computeMastery([at(1, 0, "B2"), at(0, 0, "A1")], now).mastery;
    const easyRight = computeMastery([at(1, 0, "A1"), at(0, 0, "B2")], now).mastery;
    expect(hardRight).toBeGreaterThan(easyRight);
  });
  it("is order-independent and stays within 0..1 even with bad input scores", () => {
    const a = [at(1, 1), at(0, 2), at(0.5, 3)];
    expect(computeMastery(a, now).mastery).toBeCloseTo(
      computeMastery([...a].reverse(), now).mastery,
      12,
    );
    const wild = computeMastery([at(5), at(-3)], now).mastery;
    expect(wild).toBeGreaterThanOrEqual(0);
    expect(wild).toBeLessThanOrEqual(1);
  });
  it("recomputing from the same events gives identical results (rebuildable projection)", () => {
    const events = Array.from({ length: 40 }, (_, i) => at((i % 3) / 2, i % 10));
    expect(computeMastery(events, now)).toEqual(computeMastery(events, now));
  });
});
