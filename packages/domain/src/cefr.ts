import { CEFR_LEVELS, type CefrLevel } from "@baka/contracts";

export { CEFR_LEVELS, SKILLS } from "@baka/contracts";
export type { CefrLevel, Skill } from "@baka/contracts";

/** CEFR results are ESTIMATES, never certification (BR-09). */
export function isCefrLevel(value: string): value is CefrLevel {
  return (CEFR_LEVELS as readonly string[]).includes(value);
}

/** Position on the scale: A1 = 0 ... C2 = 5. */
export function levelIndex(level: CefrLevel): number {
  return CEFR_LEVELS.indexOf(level);
}

/** Negative if a < b, 0 if equal, positive if a > b. */
export function compareLevels(a: CefrLevel, b: CefrLevel): number {
  return levelIndex(a) - levelIndex(b);
}

/** Number of bands `a` is above `b` (negative = below). */
export function bandsBetween(a: CefrLevel, b: CefrLevel): number {
  return compareLevels(a, b);
}
