import { describe, expect, it } from "vitest";
import { CEFR_LEVELS, type CefrLevel, type Skill } from "@baka/contracts";
import {
  chooseNext,
  DEFAULT_MODEL,
  estimate,
  pCorrect,
  recordAnswer,
  shouldStop,
  startPlacement,
  type ItemModel,
  type PlacementItem,
  type PlacementState,
} from "./placement";

function bank(skill: Skill, perLevel = 20): PlacementItem[] {
  return CEFR_LEVELS.flatMap((level) =>
    Array.from({ length: perLevel }, (_, i) => ({ id: `${skill}-${level}-${i}`, skill, level })),
  );
}
/** Small deterministic PRNG so simulations are reproducible. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Runs a whole test with a simulated learner whose behaviour may differ from the engine's model. */
function simulate(
  trueTheta: number,
  seed: string,
  rnd: () => number,
  truth: ItemModel,
  items: PlacementItem[],
) {
  let state: PlacementState = startPlacement("grammar", seed);
  for (;;) {
    const item = chooseNext(state, items);
    if (!item) break;
    const model = item.guess === undefined ? truth : { ...truth, guess: item.guess };
    state = recordAnswer(
      state,
      item,
      rnd() < pCorrect(trueTheta, CEFR_LEVELS.indexOf(item.level), model),
    );
  }
  return estimate(state);
}

/** Many synthetic learners spanning below-A1 to above-C2; fixed seed => reproducible numbers. */
function population(truth: ItemModel, items: PlacementItem[], N = 1000) {
  const rnd = mulberry32(20261201);
  let within1 = 0,
    exact = 0,
    totalItems = 0,
    maxItems = 0,
    confident = 0,
    confidentOk = 0;
  for (let i = 0; i < N; i++) {
    const trueTheta = -0.4 + rnd() * 5.8;
    const trueBand = Math.min(5, Math.max(0, Math.round(trueTheta)));
    const est = simulate(trueTheta, `learner-${i}`, rnd, truth, items);
    const diff = Math.abs(CEFR_LEVELS.indexOf(est.level as CefrLevel) - trueBand);
    if (diff <= 1) within1++;
    if (diff === 0) exact++;
    totalItems += est.items;
    maxItems = Math.max(maxItems, est.items);
    if (est.confidence >= 0.7) {
      confident++;
      if (diff <= 1) confidentOk++;
    }
  }
  return {
    within1: within1 / N,
    exact: exact / N,
    meanItems: totalItems / N,
    maxItems,
    confidentShare: confident / N,
    confidentAccuracy: confident ? confidentOk / confident : 1,
  };
}

describe("placement engine (TC-028)", () => {
  it("starts uncertain around A2/B1 and moves up after hard items are answered correctly", () => {
    let s = startPlacement("grammar", "x");
    const e0 = estimate(s);
    expect(e0.sd).toBeGreaterThan(1);
    s = recordAnswer(s, { id: "g1", skill: "grammar", level: "C1" }, true);
    s = recordAnswer(s, { id: "g2", skill: "grammar", level: "C1" }, true);
    expect(estimate(s).theta).toBeGreaterThan(e0.theta);
  });

  it("moves down after easy items are missed, and never leaves the scale", () => {
    let s = startPlacement("vocabulary", "x");
    for (let i = 0; i < 6; i++)
      s = recordAnswer(s, { id: `v${i}`, skill: "vocabulary", level: "A1" }, false);
    const e = estimate(s);
    expect(e.level).toBe("A1");
    expect(e.theta).toBeGreaterThanOrEqual(-1);
    expect(e.confidence).toBeGreaterThan(0.5);
  });

  it("serves items near the current estimate and never repeats one", () => {
    const items = bank("grammar");
    let s = startPlacement("grammar", "seed-1");
    const seen = new Set<string>();
    for (let i = 0; i < 14; i++) {
      const item = chooseNext(s, items);
      if (!item) break;
      expect(seen.has(item.id)).toBe(false);
      seen.add(item.id);
      s = recordAnswer(s, item, i % 2 === 0);
    }
    expect(seen.size).toBeLessThanOrEqual(14);
    expect(() =>
      recordAnswer(s, { id: [...seen][0] as string, skill: "grammar", level: "A1" }, true),
    ).toThrow();
  });

  it("is deterministic for a given seed and varies across seeds", () => {
    const run = (seed: string) => {
      const items = bank("grammar");
      let s = startPlacement("grammar", seed);
      const ids: string[] = [];
      for (;;) {
        const it = chooseNext(s, items);
        if (!it) break;
        ids.push(it.id);
        s = recordAnswer(s, it, ids.length % 3 !== 0);
      }
      return ids;
    };
    expect(run("a")).toEqual(run("a"));
    expect(run("a")).not.toEqual(run("b"));
  });

  it("stops between the minimum and maximum number of items", () => {
    const items = bank("reading");
    let s = startPlacement("reading", "s");
    expect(shouldStop(s).stop).toBe(false);
    let n = 0;
    for (;;) {
      const it = chooseNext(s, items);
      if (!it) break;
      s = recordAnswer(s, it, true);
      n++;
    }
    expect(n).toBeGreaterThanOrEqual(6);
    expect(n).toBeLessThanOrEqual(14);
    expect(shouldStop(s).stop).toBe(true);
  });

  it("copes with an exhausted bank without crashing", () => {
    const tiny = bank("listening", 1).slice(0, 2);
    let s = startPlacement("listening", "s");
    for (const it of tiny) s = recordAnswer(s, it, true);
    expect(chooseNext(s, tiny)).toBeNull();
  });
});

describe("simulation: 1000 synthetic learners (acceptance criterion F-08)", () => {
  const choiceBank = bank("grammar");
  // Half of the items are typed answers (guess ~5%): far more informative than four-option multiple choice.
  const mixedBank = choiceBank.map((it, i) => (i % 2 === 0 ? { ...it, guess: 0.05 } : it));

  it("learners who behave like the model: >= 90% within one band, tests stay within 14 items", () => {
    const r = population(DEFAULT_MODEL, choiceBank);
    expect(r.within1).toBeGreaterThanOrEqual(0.9);
    expect(r.maxItems).toBeLessThanOrEqual(14);
    expect(r.confidentAccuracy).toBeGreaterThanOrEqual(0.95); // when the engine says it is confident, it is right
  });

  it("sharper (more consistent) learners are placed even better", () => {
    expect(
      population({ discrimination: 1.6, guess: 0.25, slip: 0.03 }, choiceBank).within1,
    ).toBeGreaterThanOrEqual(0.94);
  });

  it("much noisier learners with choice-only items stay above 85% - a KNOWN weaker case that typed items fix", () => {
    const noisy: ItemModel = { discrimination: 0.9, guess: 0.28, slip: 0.1 };
    const choiceOnly = population(noisy, choiceBank).within1;
    const mixed = population(noisy, mixedBank).within1;
    expect(choiceOnly).toBeGreaterThanOrEqual(0.85);
    expect(mixed).toBeGreaterThan(choiceOnly + 0.03); // typed items clearly improve accuracy
    expect(mixed).toBeGreaterThanOrEqual(0.9);
  });

  it("a very strong learner is not dragged toward the middle by the prior", () => {
    const rnd = mulberry32(7);
    const est = simulate(
      5.2,
      "strong",
      rnd,
      { discrimination: 1.6, guess: 0.25, slip: 0.03 },
      choiceBank,
    );
    expect(["C1", "C2"]).toContain(est.level);
  });

  it("the default model is sane: harder items are never easier to answer", () => {
    for (let b = 0; b < 5; b++)
      expect(pCorrect(2, b + 1, DEFAULT_MODEL)).toBeLessThan(pCorrect(2, b, DEFAULT_MODEL));
    expect(pCorrect(-1, 5, DEFAULT_MODEL)).toBeGreaterThanOrEqual(DEFAULT_MODEL.guess);
  });
});
