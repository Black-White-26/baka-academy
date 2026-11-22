# 01 - Product Requirements Document (PRD)

## 1. Vision and problem
See 00-overview.md sections 1-2. One-line vision: *a free, structured, accountable English academy in your pocket, where AI is an optional power-up.*

## 2. Primary persona (lightweight, assumption-based)
**The self-directed adult learner** (assumption A-04/Q1 pending): studies 4-5 times a week in 20-40 minute sessions on phone and laptop; wants structure and honest feedback; has no budget for subscriptions; tolerates being teased if corrections are accurate; switches between commute (offline, short) and desk (long, typing/speaking) contexts.

**Needs:** a plan that tells them what to do today; fair level estimates; accountability that is not nagging; feedback that explains *why*; progress they can see.
**Pain points:** apps that gate quality behind payment; generic gamification; AI that is wrong but confident; losing streaks to a missed day with no recovery; lessons unusable offline.

## 3. Measurable goals (product-level)
| Goal | Measure | Target |
|---|---|---|
| Habit | Completed sessions per week | 4-5 |
| Accountability | Attendance rate (attended+late over scheduled, excluding excused/cancelled) | >= 80% |
| Assessment rhythm | Weekly assessments completed | 1 per week |
| Improvement | Targeted-skill estimate improvement per month | >= 1 skill improves (>= +0.3 CEFR sub-band units) |
| Accuracy | Repeated-mistake rate (same error type recurring within 14 days) | decreasing month over month |
| Cost | Recurring cost; AI calls per learning hour | EUR/USD 0; within free limits (see KPI-06) |

## 4. Value proposition
Structure and accountability (calendar + attendance + exams) that work offline and cost nothing, plus an optional AI teacher with a consistent correction standard and four personalities.

## 5. Requirements catalogue
Every functional requirement maps 1:1 to a feature (FR-nn = F-nn); stories refine them. Status of each is MVP.

| Requirement | Statement | Feature |
|---|---|---|
| FR-01 | The system shall be an installable PWA on strict TypeScript with CI, versioned migrations and one-command deploy/rollback. | F-01 Platform foundation (repo, CI, DB, PWA shell, deploy) |
| FR-02 | Users shall register/login/logout with secure sessions; open registration can be disabled. | F-02 Authentication & sessions |
| FR-03 | Users shall configure timezone, locale (UK/US), goals, availability, teacher and correction preferences. | F-03 Profile, settings & onboarding |
| FR-04 | Every user-owned row shall carry an owner and every API access shall be authorised against it. | F-04 Ownership & isolation |
| FR-05 | The system shall present a CEFR-structured curriculum (modules, lessons) with curated A1-A2 content. | F-05 Curriculum & lessons |
| FR-06 | The system shall run typed exercises with deterministic grading and record attempts as idempotent events. | F-06 Exercise engine & attempts |
| FR-07 | The system shall decide the next activity from level, skill scores, repeated mistakes, vocabulary retention, attendance and available time, with an explainable reason. | F-07 Learning engine |
| FR-08 | The system shall run an adaptive six-skill placement test. | F-08 Placement test |
| FR-09 | The system shall output an estimated CEFR level with confidence per skill and overall, and never promote on a single test. | F-09 CEFR estimate & promotion |
| FR-10 | The system shall deliver weekly, monthly and milestone exams from versioned, calibrated banks with explicit rubrics. | F-10 Exam engine |
| FR-11 | The system shall manage recurring, timezone-aware classes (UTC + user tz) with DST-correct materialisation. | F-11 Class calendar & recurrence |
| FR-12 | The system shall derive attendance from recorded events only via a defined state machine and create recovery lessons for missed classes. | F-12 Attendance & recovery |
| FR-13 | The system shall remind the user 15 min before class via Web Push with ICS/in-app fallbacks. | F-13 Reminders & Web Push |
| FR-14 | The system shall route AI calls through a provider-agnostic gateway with fallback, encrypted per-user keys, usage meter, caching and graceful degradation. | F-14 AI gateway |
| FR-15 | The system shall provide four teacher personalities sharing one learner profile and one correction standard, with configurable behaviour. | F-15 Teacher personas & preferences |
| FR-16 | The user shall converse with an AI teacher with corrections and summaries. | F-16 AI conversation |
| FR-17 | The system shall keep a mistake notebook (original, correction, explanation) fed by exercises and AI corrections. | F-17 Mistake notebook & corrections |
| FR-18 | The system shall assign homework from mistakes and weak skills. | F-18 Personalised homework |
| FR-19 | The user shall speak and listen via browser speech APIs with typed fallback and optional Groq Whisper. | F-19 Voice |
| FR-20 | The system shall maintain a vocabulary notebook with FSRS-based spaced repetition. | F-20 Vocabulary notebook & SRS |
| FR-21 | The user shall keep an English diary; conversations are summarised. | F-21 Diary & conversation summaries |
| FR-22 | The system shall show progress analytics and generate monthly reports. | F-22 Analytics & monthly reports |
| FR-23 | Exercises shall work offline and sync through idempotent events. | F-23 Offline & sync |
| FR-24 | The user shall export and delete their account; retention of transcripts is configurable. | F-24 Data export, deletion & retention |
| FR-25 | The system shall disclose provider data-use and gate AI usage on consent. | F-25 Privacy notices & consent |
| FR-26 | Curated content and question banks shall be schema-validated, versioned and seeded reproducibly. | F-26 Content pipeline |

### Non-functional requirements

| ID | Statement |
|---|---|
| NFR-01 | Zero running cost: every required service on a free plan, no card; learning system works with zero AI calls. |
| NFR-02 | Security: cross-user isolation, keys encrypted at rest, secrets never in client/logs, input validation, rate limiting. |
| NFR-03 | Privacy: minimal retention, no raw audio stored, export/delete, provider data-use disclosure. |
| NFR-04 | Performance: LCP <= 2.5 s on mid-range mobile (4G); exercise interaction <= 100 ms; non-AI API p95 <= 500 ms. |
| NFR-05 | Accessibility: WCAG 2.2 AA; keyboard operable; text-alternative for every audio task. |
| NFR-06 | Reliability: nightly backup, restore drill, idempotent sync, no data loss on provider failure. |
| NFR-07 | Maintainability: business rules in one shared domain package; Zod contracts shared by client and server; no duplicated logic. |
| NFR-08 | Time correctness: UTC storage + IANA tz; DST-correct recurrence. |

## 6. Features with measurable acceptance criteria
Story-level criteria live in 06-backlog.md; the criteria below are the feature-level "done" conditions.

| Feature | Description | Measurable acceptance criteria |
|---|---|---|
| F-01 Platform foundation | Repo, CI, DB, PWA shell, deploy | CI green on main; PWA installable on Android Chrome, desktop Chrome and iOS home screen; rollback <= 10 min |
| F-02 Authentication | Email+password, sessions, lockdown, recovery codes | 100% of protected routes return 401 unauthenticated; registration disabled after owner setup |
| F-03 Profile/onboarding | Timezone, locale, goals, availability, teacher | Onboarding completable in <= 5 min with defaults; invalid IANA tz rejected |
| F-04 Isolation | Owner on every row, API guard | Isolation suite attacks 100% of user-owned endpoints with 0 leaks |
| F-05 Curriculum | A1-A2 modules/lessons | >= 25 A1 and 25 A2 lessons playable; each lesson 10-25 minutes; UK/US variants resolved |
| F-06 Exercises | 7 exercise types, deterministic grading | Grader unit tests >= 95% branch coverage; same input always same grade; works offline |
| F-07 Learning engine | Explainable next activity | Every recommendation carries >= 1 reason code; engine is a pure function (no network); decision p95 <= 50 ms |
| F-08 Placement | Adaptive, six skills | 1000-run simulation places synthetic learners within +/-1 band in >= 90%; total duration <= 45 min across resumable sections |
| F-09 CEFR estimate | Level + confidence, no single-test promotion | Output always labelled estimated; promotion needs >= 2 independent assessments in different weeks, confidence >= 0.7 |
| F-10 Exams | Weekly/monthly/milestone | Weekly ~15-20 min, monthly ~45 min; no question version repeated in consecutive exams; attempts immutable |
| F-11 Calendar | Recurring tz-aware classes | DST matrix (spring gap, autumn overlap, tz change, leap day) 100% pass |
| F-12 Attendance | Nine states from events only; recovery | 0 transitions without a recorded event; recovery lesson created within 1 tick of a missed close |
| F-13 Reminders | Push + ICS + in-app | Reminder delivered at T-15 min +/- 2 min in 95% of test runs (push); ICS feed validates in two calendar apps |
| F-14 AI gateway | Fallback, vault, meter, cache, degrade | Forced 429 on provider N falls to N+1; all-exhausted yields free mode; keys appear in 0 logs/responses |
| F-15 Teachers | Four personas + settings | 7 listed settings persist and apply; correction objects identical across personas on golden set |
| F-16 Conversation | AI chat + scripted fallback | Streaming first token <= 3 s p50 when provider healthy; free mode offers >= 10 scripted role-plays |
| F-17 Mistake notebook | Original, correction, explanation | 100% of wrong exercise answers create entries; AI corrections labelled with confidence |
| F-18 Homework | From mistakes and weak skills | Homework generated with 0 AI calls in free mode; due dates tracked |
| F-19 Voice | Browser STT/TTS, typed fallback | Capability detection on 4 browsers; typed input path always available |
| F-20 Vocabulary/SRS | Notebook + FSRS | Scheduler outputs match ts-fsrs reference; daily review works offline |
| F-21 Diary/summaries | Diary, summaries, retention | Raw audio stored: never; transcripts purged per retention setting (tested) |
| F-22 Analytics/reports | Dashboards, monthly report | Every chart number reconciles to raw events in an automated test |
| F-23 Offline/sync | Outbox, idempotent events | Duplicate/reordered/partial batches produce 0 duplicate attempts |
| F-24 Data rights | Export, delete, retention | Export covers 100% of user tables; deletion leaves 0 rows (scan) |
| F-25 Privacy/consent | Provider notices and gate | No AI call possible without recorded consent for that provider |
| F-26 Content pipeline | Validated, versioned content | Invalid content blocks CI; seeds idempotent; content version recorded on every attempt |

## 7. User stories
All 73 engineering stories and 8 content stories with acceptance criteria, estimates and tasks are in **06-backlog.md** (INVEST-checked: each is independently testable and fits within one sprint; the largest are 8 SP).

## 8. Key user journeys
| ID | Journey | Steps | Screens |
|---|---|---|---|
| J-01 | First run | Register -> onboarding (goal, availability, teacher, privacy) -> placement (resumable) -> result with confidence -> first plan | S-01, S-02, S-03..S-05, S-06 |
| J-02 | Daily study | Today -> recommended activity (reason shown) -> lesson/exercises -> mistakes captured -> summary | S-06, S-09..S-11, S-22 |
| J-03 | Attend a class | Reminder (push/ICS) -> open class -> check-in within grace -> complete >= 70% -> attended | S-12, S-13, S-09 |
| J-04 | Missed class | Window closes -> missed -> recovery lesson scheduled -> complete | S-12, S-13 |
| J-05 | Conversation | Open chat -> teacher persona -> correction (timing mode) -> summary -> mistakes/vocabulary saved | S-18, S-19, S-20, S-22 |
| J-06 | Weekly exam and promotion | Exam due -> take -> result -> evidence log -> promotion decision (or not) | S-15..S-17 |
| J-07 | Offline study | Airplane mode -> lesson/review -> events queued -> reconnect -> synced once | S-09, S-21, S-30 |
| J-08 | AI quota exhausted | Chat call 429 -> fallback chain -> exhausted -> banner "free mode" -> scripted role-play | S-18, S-27 |
| J-09 | Monthly report | Month ends -> report generated -> goals for next month | S-25 |
| J-10 | Leave | Export data -> delete account -> confirmation | S-29 |

## 9. Business rules

| ID | Rule |
|---|---|
| BR-01 | Attendance defaults: reminder 15 min before; check-in grace 10 min after start; check-in required; minimum completion 70%. All are user-configurable within bounds (reminder 0-120 min, grace 0-30 min, completion 50-100%). |
| BR-02 | Opening a lesson or the app is never attendance. Attendance derives only from recorded events: `checked_in`, `activity_completed`, `session_completed`, `marked_excused`, `rescheduled`, `cancelled`, `auto_closed`. |
| BR-03 | Completion % = planned activity minutes completed / planned activity minutes (not wall-clock time). |
| BR-04 | States and transitions: scheduled -> in_progress (check-in on time) ; scheduled -> in_progress with late flag (check-in after grace but before end); in_progress -> attended (>= completion threshold and on-time) / late (>= threshold, late check-in) / incomplete (< threshold at end); scheduled -> missed (no check-in by end); scheduled -> excused (user marks, reason required); scheduled -> rescheduled (moved before start, linked to new session); scheduled -> cancelled (user cancels before start). Terminal states cannot be reopened except excused-after-the-fact within 48 h. |
| BR-05 | A missed class creates one recovery lesson (shorter, same objectives) due within 7 days. Recovery attendance is tracked separately and never rewrites the original state. |
| BR-06 | Exam cadence: one weekly exam per week (skills rotated so all six are covered every 4 weeks); one monthly exam per calendar month in the user's timezone; milestone exam when module-set completion >= 100% and engine proposes promotion. |
| BR-07 | Promotion: official level changes only when (a) >= 2 independent assessments (placement or exam) in different calendar weeks support the higher level, (b) overall confidence >= 0.7, (c) no assessed skill is more than one CEFR band below the target level (weakest-skill rule). A single test never promotes. Demotion requires the same evidence in reverse and is shown as "review level". |
| BR-08 | Overall level = median of skill estimates, capped at (weakest skill + 1 band). Writing/speaking estimates that are self-assessed carry half weight. |
| BR-09 | Results are estimates, never certification; UI always says so. |
| BR-10 | Spaced repetition: FSRS defaults (target retention 0.90), max 20 new items/day and 100 reviews/day (configurable). |
| BR-11 | AI usage: soft daily limit per provider (default 80% of the user-set provider cap); non-essential calls (pre-generation, report narrative) stop first. |
| BR-12 | Data retention: transcripts and summaries kept per user setting (default 90 days for transcripts, summaries until deleted); raw audio never stored. |
| BR-13 | Correction standard: the correction object (error, correction, type, explanation) is produced independently of persona; persona changes only wording/tone around it. |
| BR-14 | Every AI-derived artefact is labelled as AI-generated and low-confidence items as "verify". |

## 10. MVP scope, post-MVP, out of scope
MVP = all F-01..F-26 above, delivered in Sprints 0-8. Post-MVP and out-of-scope lists: 00-overview.md section 3 and 06-backlog.md INIT-2.

## 11. KPIs (to validate with real use; not guarantees)
| ID | KPI | Target | Source |
|---|---|---|---|
| KPI-01 | Completed sessions / week | 4-5 | session events |
| KPI-02 | Attendance rate | >= 80% | attendance states |
| KPI-03 | Weekly assessments completed | >= 1 per week | exam attempts |
| KPI-04 | Targeted-skill improvement | >= 1 skill per month | skill estimates |
| KPI-05 | Repeated-mistake rate | month-over-month decrease | mistake entries |
| KPI-06 | AI calls per learning hour | <= value that keeps daily usage under soft limits (initial target: <= 20 live calls/hour) | ai_usage |
| KPI-07 | Free-mode completeness | 100% of MVP features usable with zero AI | audit matrix |
| KPI-08 | Retention proxy: weeks with >= 3 sessions | >= 8 of first 12 weeks | events |

## 12. Assumptions and constraints
See 00-overview.md sections 4.5-4.8.
