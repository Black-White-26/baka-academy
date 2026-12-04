import { CEFR_LEVELS, type CefrLevel, type Skill } from "@baka/contracts";

/**
 * Adaptive placement for ONE objective skill (grammar, vocabulary, reading, listening).
 * Bayesian ability estimate on a fixed grid (EAP): after every answer the posterior over the learner's ability
 * is updated; the next item is the unused one whose difficulty is closest to the current estimate; the test
 * stops when the estimate is precise enough or the item budget is spent. Pure, deterministic for a given seed,
 * and independent of any AI model (docs/03-architecture.md section 5, ADR-007).
 *
 * Scale: ability and item difficulty share one axis where A1 = 0, A2 = 1, ... C2 = 5. A learner whose ability
 * equals an item's difficulty answers it correctly about half of the time (above guessing).
 */
export const THETA_MIN = -1;
export const THETA_MAX = 6;
export const THETA_STEP = 0.1;
const GRID = Array.from(
  { length: Math.round((THETA_MAX - THETA_MIN) / THETA_STEP) + 1 },
  (_, i) => THETA_MIN + i * THETA_STEP,
);

export interface ItemModel {
  /** How sharply the chance of a correct answer rises around the item's difficulty. */
  discrimination: number;
  /** Chance of a correct answer by guessing (0.25 for four-option multiple choice). */
  guess: number;
  /** Chance of a wrong answer despite knowing it (typos, slips). */
  slip: number;
}
/** Calibrated against simulated learners (docs/sprint-3): sharper assumptions made the engine overconfident. */
export const DEFAULT_MODEL: ItemModel = { discrimination: 1.1, guess: 0.25, slip: 0.08 };

export interface PlacementItem {
  id: string;
  skill: Skill;
  level: CefrLevel;
  /**
   * Chance of answering correctly by guessing. 0.25 for four-option multiple choice (the default); about 0.05 for
   * typed answers, which are far more informative per question.
   */
  guess?: number;
}

export interface PlacementRules {
  minItems: number;
  maxItems: number;
  /** Stop once the posterior standard deviation is at most this (in CEFR bands). */
  targetSd: number;
  /** Prior belief about the learner before any answer. */
  priorMean: number;
  priorSd: number;
}
/** A wide prior (sd 3) keeps the engine from pulling very weak or very strong learners toward the middle. */
export const DEFAULT_RULES: PlacementRules = {
  minItems: 6,
  maxItems: 14,
  targetSd: 0.5,
  priorMean: 1.5,
  priorSd: 3,
};

export interface PlacementState {
  skill: Skill;
  /** Selection tie-breaks derive from this, so the same seed always yields the same test. */
  seed: string;
  /** Normalised posterior over GRID. */
  posterior: readonly number[];
  asked: readonly { itemId: string; level: CefrLevel; correct: boolean }[];
}

export function pCorrect(
  theta: number,
  difficulty: number,
  model: ItemModel = DEFAULT_MODEL,
): number {
  const logistic = 1 / (1 + Math.exp(-model.discrimination * (theta - difficulty)));
  return model.guess + (1 - model.guess - model.slip) * logistic;
}

const normalise = (w: number[]): number[] => {
  const sum = w.reduce((a, b) => a + b, 0);
  return sum > 0 ? w.map((x) => x / sum) : w.map(() => 1 / w.length);
};

export function startPlacement(
  skill: Skill,
  seed: string,
  rules: PlacementRules = DEFAULT_RULES,
): PlacementState {
  const prior = GRID.map((t) => Math.exp(-0.5 * ((t - rules.priorMean) / rules.priorSd) ** 2));
  return { skill, seed, posterior: normalise(prior), asked: [] };
}

export function recordAnswer(
  state: PlacementState,
  item: PlacementItem,
  correct: boolean,
  model: ItemModel = DEFAULT_MODEL,
): PlacementState {
  if (state.asked.some((a) => a.itemId === item.id))
    throw new Error(`item ${item.id} was already answered`);
  const d = CEFR_LEVELS.indexOf(item.level);
  const itemModel: ItemModel = item.guess === undefined ? model : { ...model, guess: item.guess };
  const next = normalise(
    GRID.map((t, i) => {
      const p = pCorrect(t, d, itemModel);
      return (state.posterior[i] ?? 0) * (correct ? p : 1 - p);
    }),
  );
  return {
    ...state,
    posterior: next,
    asked: [...state.asked, { itemId: item.id, level: item.level, correct }],
  };
}

export interface PlacementEstimate {
  /** Posterior mean ability on the 0..5 scale. */
  theta: number;
  sd: number;
  level: CefrLevel;
  /** Probability (0..1) that the learner's true band is the reported one. */
  confidence: number;
  items: number;
}

export function estimate(state: PlacementState): PlacementEstimate {
  let mean = 0;
  state.posterior.forEach((p, i) => (mean += p * (GRID[i] ?? 0)));
  let variance = 0;
  state.posterior.forEach((p, i) => (variance += p * ((GRID[i] ?? 0) - mean) ** 2));
  const bandIndex = Math.min(5, Math.max(0, Math.round(mean)));
  const lo = bandIndex === 0 ? -Infinity : bandIndex - 0.5;
  const hi = bandIndex === 5 ? Infinity : bandIndex + 0.5;
  let confidence = 0;
  state.posterior.forEach((p, i) => {
    const t = GRID[i] ?? 0;
    if (t >= lo && t < hi) confidence += p;
  });
  return {
    theta: mean,
    sd: Math.sqrt(variance),
    level: CEFR_LEVELS[bandIndex] as CefrLevel,
    confidence: Math.min(1, confidence),
    items: state.asked.length,
  };
}

/** Deterministic pseudo-random tie-break so different seeds see different (but reproducible) items. */
export function seededRank(seed: string, id: string): number {
  let h = 0x811c9dc5;
  for (const ch of `${seed}|${id}`) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function shouldStop(
  state: PlacementState,
  rules: PlacementRules = DEFAULT_RULES,
): { stop: boolean; reason: "max_items" | "precise" | "continue" } {
  const n = state.asked.length;
  if (n >= rules.maxItems) return { stop: true, reason: "max_items" };
  if (n >= rules.minItems && estimate(state).sd <= rules.targetSd)
    return { stop: true, reason: "precise" };
  return { stop: false, reason: "continue" };
}

/** Next item for this skill: unused, closest in difficulty to the current estimate; null when finished or the bank is exhausted. */
export function chooseNext(
  state: PlacementState,
  bank: readonly PlacementItem[],
  rules: PlacementRules = DEFAULT_RULES,
): PlacementItem | null {
  if (shouldStop(state, rules).stop) return null;
  const used = new Set(state.asked.map((a) => a.itemId));
  const target = estimate(state).theta;
  const candidates = bank.filter((i) => i.skill === state.skill && !used.has(i.id));
  if (!candidates.length) return null;
  return [...candidates].sort((a, b) => {
    const da = Math.abs(CEFR_LEVELS.indexOf(a.level) - target);
    const db = Math.abs(CEFR_LEVELS.indexOf(b.level) - target);
    return (
      da - db ||
      seededRank(state.seed, a.id) - seededRank(state.seed, b.id) ||
      a.id.localeCompare(b.id)
    );
  })[0] as PlacementItem;
}
