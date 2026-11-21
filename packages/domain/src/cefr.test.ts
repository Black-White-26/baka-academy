import { describe, expect, it } from "vitest";
import { bandsBetween, CEFR_LEVELS, compareLevels, isCefrLevel, levelIndex } from "./index";

describe("cefr", () => {
  it("orders levels A1..C2", () => {
    expect(CEFR_LEVELS.map(levelIndex)).toEqual([0, 1, 2, 3, 4, 5]);
  });
  it("compares levels", () => {
    expect(compareLevels("A2", "B1")).toBeLessThan(0);
    expect(compareLevels("C1", "C1")).toBe(0);
    expect(bandsBetween("B2", "A2")).toBe(2);
  });
  it("guards unknown values", () => {
    expect(isCefrLevel("B1")).toBe(true);
    expect(isCefrLevel("D1")).toBe(false);
  });
});
