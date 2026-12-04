# Sprint 3 (part 1) - placement engine, CEFR estimate, promotion rules

Date: 2026-12-02. Pure rules in `packages/domain`; no database, API, screens or question content yet. Verified: 67 domain tests incl. a 1000-learner simulation and mutation tests of every promotion safeguard.

## Placement engine (US-030)
Bayesian ability estimate per objective skill (grammar, vocabulary, reading, listening) on the CEFR scale A1=0 ... C2=5. After each answer the posterior is updated; the next item is the unused one closest in difficulty to the estimate; the test stops at 6-14 items or when precise enough (sd <= 0.5 band). Deterministic for a given seed. This replaces the plain "staircase" in the plan because it also yields a confidence value.

### Simulation (1000 synthetic learners from below A1 to above C2, fixed seed)
| Learner behaviour vs the engine's model | Items | Within +/-1 band | Notes |
|---|---|---|---|
| First draft (prior sd 1.5, sharper model than learners) | ~14 | 89.5% | C2 learners pulled inward (bias -0.33); engine overconfident |
| **Defaults adopted** (flat prior sd 3, calibrated model), learners match | ~14 | **92.2%** | meets the >= 90% target; confident results 97% right |
| Sharper learners | ~14 | 96.8% | |
| Much noisier learners, multiple-choice only | ~14 | **86.8%** | below target: known weak case |
| Much noisier learners, half typed answers | ~14 | 91.3% | typed items fix it |
| Much noisier learners, typed answers only | ~14 | 94.4% | |

**Caveat:** these learners are simulated assumptions, not real people. Recalibrate with real attempts (PM-07) before trusting the numbers.

### Consequences for the plan
1. **Question design:** the placement bank should mix typed answers with multiple choice (typed answers are guess-resistant, so they carry far more information per question). `PlacementItem.guess` supports this. Audio/typing logistics for listening still to decide.
2. **Test length:** 14 items x 4 objective skills = up to 56 questions plus writing and speaking; plan around 35-40 minutes. If real learners prove noisier than assumed, raise `maxItems` to ~17.
3. **Single-test confidence stays modest** (about 15% of simulated runs reach >= 0.7 at 14 items). That is why level changes need several assessments (below); carrying the posterior from one assessment to the next is a later improvement.

## Overall estimate (US-032)
`combineSkills`: weighted median of skill levels (self-assessed writing/speaking count half), never above the weakest skill + 1 band, confidence reduced when skills are self-assessed (capped at 0.6), missing, or in wide disagreement. Always labelled "Estimated level, not an official certification" and marked provisional below 0.7.

## Promotion rules (US-035, BR-07)
`evaluatePromotion`: a single assessment can never change the level; promotion needs two supporting assessments in different ISO weeks (in the learner's own time zone), confidence >= 0.7 on both, the latest assessment still supporting it, and no skill more than one band below the target; one level at a time; the reverse is a "review level" suggestion with the same evidence. Every decision returns reason codes and the assessment ids behind it.
Mutation-tested: removing any of single-test, same-week, confidence, weakest-skill or one-level-at-a-time makes tests fail.

## Not built yet (rest of Sprint 3)
Question bank schema and rubric authoring (US-029), placement flow API and screens (US-031), exam assembly and results (US-033), free-mode rubric self-assessment (US-034), listening/dictation/matching exercise types (US-036), database tables for assessments, and the question content itself (needs an author: Q3).
