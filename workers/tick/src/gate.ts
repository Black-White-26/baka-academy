/** Pure scheduling decisions (no I/O) so the gate is unit-testable. All times are epoch seconds. */
export const SAFETY_INTERVAL_SECONDS = 3600; // forced tick at least hourly
export const LEAD_SECONDS = 60; // wake slightly before the due time

/** Wake the app only when something is due (keeps the database asleep otherwise). */
export function shouldTick(now: number, nextDueAt: number | null): boolean {
  if (nextDueAt === null) return true; // never ticked: bootstrap
  return now >= nextDueAt - LEAD_SECONDS;
}

/** Clamp the app's answer: never later than the safety interval, never in the past. */
export function clampNextDue(now: number, requested: number): number {
  const lower = now + 30;
  const upper = now + SAFETY_INTERVAL_SECONDS;
  return Math.min(Math.max(requested, lower), upper);
}

/** A schedule change can only bring the next tick forward. */
export function applyRefresh(current: number | null, requested: number): number {
  return current === null ? requested : Math.min(current, requested);
}
