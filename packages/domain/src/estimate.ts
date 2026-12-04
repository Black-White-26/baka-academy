import { CEFR_LEVELS, SKILLS, type CefrLevel, type Skill } from "@baka/contracts";

/** What one assessment says about one skill. */
export interface SkillEvidence {
  skill: Skill;
  level: CefrLevel;
  /** 0..1: how sure we are that this is the learner's band. */
  confidence: number;
  /** true = automatically scored; false = self-assessed against a rubric (writing/speaking in free mode). */
  verified: boolean;
}

export const ESTIMATE_LABEL = "Estimated level, not an official certification";
export const SELF_ASSESSED_WEIGHT = 0.5;
export const SELF_ASSESSED_MAX_CONFIDENCE = 0.6;
export const CONFIDENT_THRESHOLD = 0.7;

export interface OverallEstimate {
  level: CefrLevel;
  confidence: number;
  /** Always true wording: results are estimates (BR-09). */
  label: typeof ESTIMATE_LABEL;
  /** Below the confidence threshold: show as provisional and ask for more evidence. */
  provisional: boolean;
  skillsAssessed: number;
  reasons: string[];
}

const idx = (l: CefrLevel) => CEFR_LEVELS.indexOf(l);

/**
 * Combines per-skill estimates into one overall estimate (BR-08):
 * - weighted median of the skill levels, self-assessed skills at half weight;
 * - the overall level never exceeds the weakest assessed skill plus one band;
 * - confidence is the weighted mean of skill confidences (self-assessed capped at 0.6), reduced when few skills
 *   were assessed or when the skills disagree widely.
 * Returns null when nothing was assessed. Pure and order-independent.
 */
export function combineSkills(evidence: readonly SkillEvidence[]): OverallEstimate | null {
  // keep one entry per skill (the last one supplied wins), in a fixed order for determinism
  const bySkill = new Map<Skill, SkillEvidence>();
  for (const e of evidence) bySkill.set(e.skill, e);
  const list = SKILLS.flatMap((s) => (bySkill.has(s) ? [bySkill.get(s) as SkillEvidence] : []));
  if (!list.length) return null;

  const reasons: string[] = [];
  const weights = list.map((e) => (e.verified ? 1 : SELF_ASSESSED_WEIGHT));
  const total = weights.reduce((a, b) => a + b, 0);

  // weighted median
  const order = list
    .map((e, i) => ({ i: idx(e.level), w: weights[i] as number }))
    .sort((a, b) => a.i - b.i);
  let cum = 0;
  let median = order[order.length - 1]?.i ?? 0;
  for (const o of order) {
    cum += o.w;
    if (cum >= total / 2) {
      median = o.i;
      break;
    }
  }

  const weakest = Math.min(...list.map((e) => idx(e.level)));
  const strongest = Math.max(...list.map((e) => idx(e.level)));
  let overall = median;
  if (overall > weakest + 1) {
    overall = weakest + 1;
    reasons.push("CAPPED_BY_WEAKEST_SKILL");
  }

  const skillConf = list.map((e) =>
    e.verified ? e.confidence : Math.min(e.confidence, SELF_ASSESSED_MAX_CONFIDENCE),
  );
  let confidence = skillConf.reduce((s, c, i) => s + c * (weights[i] as number), 0) / total;
  if (list.some((e) => !e.verified)) reasons.push("INCLUDES_SELF_ASSESSED_SKILLS");
  if (list.length < 4) {
    confidence = Math.min(confidence, 0.5);
    reasons.push("FEW_SKILLS_ASSESSED");
  } else if (list.length < SKILLS.length) {
    confidence *= 0.9;
    reasons.push("NOT_ALL_SKILLS_ASSESSED");
  }
  if (strongest - weakest >= 3) {
    confidence *= 0.85;
    reasons.push("SKILLS_DISAGREE");
  }
  confidence = Math.max(0, Math.min(1, confidence));

  return {
    level: CEFR_LEVELS[overall] as CefrLevel,
    confidence,
    label: ESTIMATE_LABEL,
    provisional: confidence < CONFIDENT_THRESHOLD,
    skillsAssessed: list.length,
    reasons,
  };
}
