import { CEFR_LEVELS, type CefrLevel } from "@baka/contracts";

export interface AttemptRecord {
  score: number; // 0..1 as graded
  level: CefrLevel; // difficulty of the exercise
  occurredAt: Date;
}

export interface MasteryOptions {
  /** Evidence loses half its weight after this many days. */
  halfLifeDays: number;
  /** Starting belief and how many "virtual attempts" it is worth. */
  prior: number;
  priorWeight: number;
}

export const DEFAULT_MASTERY: MasteryOptions = { halfLifeDays: 14, prior: 0.5, priorWeight: 2 };

export interface MasteryResult {
  /** 0..1 */
  mastery: number;
  /** Raw number of attempts used. */
  n: number;
  /** Sum of recency/difficulty weights (how much evidence there really is). */
  evidence: number;
}

/** Harder exercises count a little more: A1 = 1.0 ... C2 = 1.5. */
export function difficultyWeight(level: CefrLevel): number {
  return 1 + CEFR_LEVELS.indexOf(level) * 0.1;
}

/**
 * Recency- and difficulty-weighted accuracy with a Bayesian-style prior. Pure and order-independent, so it
 * can always be recomputed from raw attempt events (docs/01-prd.md BR, US-026).
 */
export function computeMastery(
  attempts: readonly AttemptRecord[],
  now: Date,
  options: MasteryOptions = DEFAULT_MASTERY,
): MasteryResult {
  let weighted = options.prior * options.priorWeight;
  let total = options.priorWeight;
  let evidence = 0;
  for (const a of attempts) {
    const ageDays = Math.max(0, (now.getTime() - a.occurredAt.getTime()) / 86_400_000);
    const w = Math.pow(0.5, ageDays / options.halfLifeDays) * difficultyWeight(a.level);
    weighted += w * Math.min(1, Math.max(0, a.score));
    total += w;
    evidence += w;
  }
  return { mastery: weighted / total, n: attempts.length, evidence };
}
