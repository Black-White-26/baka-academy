/** CEFR scale. Results derived from it are ESTIMATES, never certification (BR-09). */
export const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type CefrLevel = (typeof CEFR_LEVELS)[number];

export const SKILLS = [
  "grammar",
  "vocabulary",
  "reading",
  "listening",
  "writing",
  "speaking",
] as const;
export type Skill = (typeof SKILLS)[number];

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
