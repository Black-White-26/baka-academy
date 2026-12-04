import { CEFR_LEVELS, type CefrLevel, type Skill } from "@baka/contracts";
import { CONFIDENT_THRESHOLD, type OverallEstimate } from "./estimate";

export interface AssessmentRecord {
  id: string;
  at: Date;
  kind: "placement" | "weekly" | "monthly" | "milestone";
  overall: Pick<OverallEstimate, "level" | "confidence">;
  skills: Partial<Record<Skill, CefrLevel>>;
}

export type PromotionDecision = "promote" | "hold" | "review";

export interface PromotionResult {
  decision: PromotionDecision;
  /** Present for promote (next level) and review (previous level). */
  to?: CefrLevel;
  reasons: string[];
  /** Assessment ids that justify the decision (shown to the learner). */
  evidence: string[];
}

const idx = (l: CefrLevel) => CEFR_LEVELS.indexOf(l);

/** ISO week (Monday start) of a moment in the learner's time zone, e.g. "2026-W49". */
export function weekKey(at: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const date = Date.UTC(get("year"), get("month") - 1, get("day"));
  const dayFromMonday = (new Date(date).getUTCDay() + 6) % 7;
  const thursday = new Date(date + (3 - dayFromMonday) * 86_400_000);
  const isoYear = thursday.getUTCFullYear();
  const week = 1 + Math.floor((thursday.getTime() - Date.UTC(isoYear, 0, 1)) / 86_400_000 / 7);
  return `${isoYear}-W${String(week).padStart(2, "0")}`;
}

/**
 * First level after the placement test: it is only PROVISIONAL until more evidence arrives, and the placement
 * confidence decides how bold it is allowed to be.
 */
export function initialLevel(placement: Pick<OverallEstimate, "level" | "confidence">): {
  level: CefrLevel;
  provisional: boolean;
} {
  return { level: placement.level, provisional: placement.confidence < CONFIDENT_THRESHOLD };
}

/** Latest assessment per calendar week (in the learner's zone), newest week first. */
function latestPerWeek(
  assessments: readonly AssessmentRecord[],
  timeZone: string,
): AssessmentRecord[] {
  const byWeek = new Map<string, AssessmentRecord>();
  for (const a of assessments) {
    const k = weekKey(a.at, timeZone);
    const prev = byWeek.get(k);
    if (!prev || a.at > prev.at || (a.at.getTime() === prev.at.getTime() && a.id > prev.id))
      byWeek.set(k, a);
  }
  return [...byWeek.values()].sort(
    (a, b) => b.at.getTime() - a.at.getTime() || a.id.localeCompare(b.id),
  );
}

/**
 * Level change rules (BR-07). A single assessment can NEVER change the official level.
 * Promotion needs: two supporting assessments in different calendar weeks, confidence >= 0.7 on both, the most
 * recent assessment still supporting it, and no skill in the latest one more than one band below the target.
 * Only one level at a time. The reverse (a "review level" suggestion) needs the same amount of evidence.
 */
export function evaluatePromotion(input: {
  official: CefrLevel;
  assessments: readonly AssessmentRecord[];
  timeZone: string;
}): PromotionResult {
  const { official, timeZone } = input;
  const o = idx(official);
  const weekly = latestPerWeek(input.assessments, timeZone);
  const latest = weekly[0];
  if (!latest) return { decision: "hold", reasons: ["NO_ASSESSMENTS"], evidence: [] };

  const supports = (a: AssessmentRecord, target: number) => idx(a.overall.level) >= target;
  const target = o + 1;

  if (target <= 5 && supports(latest, target)) {
    const supporting = weekly.filter((a) => supports(a, target));
    if (supporting.length < 2) {
      const sameWeekExtra = input.assessments.filter((a) => supports(a, target)).length >= 2;
      return {
        decision: "hold",
        reasons: [sameWeekExtra ? "SAME_WEEK" : "NEEDS_SECOND_ASSESSMENT"],
        evidence: [latest.id],
      };
    }
    const [a, b] = supporting as [AssessmentRecord, AssessmentRecord];
    if (a.overall.confidence < CONFIDENT_THRESHOLD || b.overall.confidence < CONFIDENT_THRESHOLD) {
      return { decision: "hold", reasons: ["LOW_CONFIDENCE"], evidence: [a.id, b.id] };
    }
    const weak = Object.entries(latest.skills).filter(
      ([, l]) => l !== undefined && idx(l as CefrLevel) < target - 1,
    );
    if (weak.length) {
      return {
        decision: "hold",
        reasons: weak.map(([s]) => `WEAK_SKILL:${s}`).sort(),
        evidence: [a.id, b.id],
      };
    }
    return {
      decision: "promote",
      to: CEFR_LEVELS[target] as CefrLevel,
      reasons: ["TWO_ASSESSMENTS_CONFIRM"],
      evidence: [a.id, b.id],
    };
  }

  const down = o - 1;
  if (down >= 0 && idx(latest.overall.level) <= down) {
    const below = weekly.filter((a) => idx(a.overall.level) <= down);
    if (
      below.length >= 2 &&
      below.slice(0, 2).every((a) => a.overall.confidence >= CONFIDENT_THRESHOLD)
    ) {
      return {
        decision: "review",
        to: CEFR_LEVELS[down] as CefrLevel,
        reasons: ["TWO_ASSESSMENTS_BELOW_LEVEL"],
        evidence: below.slice(0, 2).map((a) => a.id),
      };
    }
    return {
      decision: "hold",
      reasons: [below.length < 2 ? "NEEDS_SECOND_ASSESSMENT" : "LOW_CONFIDENCE"],
      evidence: [latest.id],
    };
  }

  const supportedEarlier = weekly.some((a) => supports(a, target));
  return {
    decision: "hold",
    reasons: [
      supportedEarlier && target <= 5
        ? "LATEST_BELOW_TARGET"
        : target > 5
          ? "AT_MAX_LEVEL"
          : "NOT_ENOUGH_EVIDENCE",
    ],
    evidence: [latest.id],
  };
}
