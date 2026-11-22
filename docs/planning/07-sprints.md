# 07 - Sprint Plan, Roadmap and Dependencies

## Planning basis
- Nine sprints (S0-S8) instead of seven (decision D-01, ADR-018): the brief's scope totals ~282 SP bottom-up; seven 2-week sprints at ~30 SP carry ~210. S3 and S4 run 3 weeks (algorithmic and state-machine risk). Total **20 weeks**, plus the parallel content track.
- Capacity assumption A-03: one developer with AI coding assistance, ~30 SP per 2 weeks. Changes with Q2.
- P2 stories (US-017, US-066) are droppable buffers. Moving the Sprint 8 stretch story out leaves 29 SP.
- Roadmap: S0-S2 "usable offline academy without AI" (first real use after S2); S3-S4 "assessed and accountable"; S5-S6 "AI teacher"; S7-S8 "retention, analytics, data rights, release".
- Release strategy: deploy from S0; personal dogfooding begins at end of S2 with A1 content.

```mermaid
gantt
  dateFormat  YYYY-MM-DD
  title Roadmap (relative weeks from approval)
  axisFormat  W%W
  section Engineering
  S0 Foundation           :s0, 2027-01-04, 14d
  S1 Identity             :s1, after s0, 14d
  S2 Curriculum+engine    :s2, after s1, 14d
  S3 Placement+exams      :s3, after s2, 21d
  S4 Calendar+attendance  :s4, after s3, 21d
  S5 AI gateway           :s5, after s4, 14d
  S6 Teachers+voice       :s6, after s5, 14d
  S7 SRS+analytics        :s7, after s6, 14d
  S8 Offline+release      :s8, after s7, 14d
  section Content
  CT-001 A1 content       :c1, 2027-01-18, 28d
  CT-004/005 Placement bank :c2, after c1, 35d
  CT-002/006 A2 + exams   :c3, after c2, 70d
```
(Dates are illustrative; real start follows approval.)

## Dependency overview
- Hard prerequisites: S0 (DB, CI, deploy) -> everything. S1 repository pattern -> every later API. US-019/US-022/US-023 -> all learning, assessment and offline work. US-029 -> placement/exams. US-037/US-039 -> reminders/attendance. US-045/US-046 -> all AI features.
- Spikes with go/no-go impact: US-009 (scheduler/Neon), US-010 (timezone), US-004 (Serwist + Next 16), US-045 (Gemini compat URL).

## Sprint summary

| Sprint | Name | Weeks | Cumulative weeks | Stories | SP | Priority mix |
|---|---|---|---|---|---|---|
| 0 | Foundation | 2 | 2 | 10 | 29 | P0:7 P1:3 P2:0 |
| 1 | Identity & isolation | 2 | 4 | 8 | 31 | P0:5 P1:2 P2:1 |
| 2 | Curriculum & learning engine (no AI) | 2 | 6 | 8 | 31 | P0:8 P1:0 P2:0 |
| 3 | Placement & exam engine | 3 | 9 | 8 | 37 | P0:7 P1:1 P2:0 |
| 4 | Calendar, attendance & reminders | 3 | 12 | 8 | 35 | P0:6 P1:2 P2:0 |
| 5 | AI gateway | 2 | 14 | 7 | 30 | P0:7 P1:0 P2:0 |
| 6 | Teachers, conversation, corrections & voice | 2 | 16 | 8 | 30 | P0:5 P1:3 P2:0 |
| 7 | Vocabulary, SRS, analytics & reports | 2 | 18 | 7 | 27 | P0:5 P1:2 P2:0 |
| 8 | Offline hardening, data rights & release | 2 | 20 | 9 | 32 | P0:7 P1:1 P2:1 |

Total: 282 SP over 20 weeks. Capacity assumption: one developer working with AI coding assistance at ~30 SP per 2-week sprint (assumption A-03; see Q2).


## Sprint 0 - Foundation (2 weeks, 29 SP)

**Goal:** A deployable, tested empty shell: repo, CI, DB+migrations, installable PWA, scheduler and timezone spikes de-risked.

| Story | Title | Pri | SP | Dependencies | Critical path |
|---|---|---|---|---|---|
| US-001 | Repository and tooling scaffold | P0 | 3 | - | no |
| US-002 | Continuous integration pipeline | P0 | 3 | US-001 | no |
| US-003 | Database provisioning and migration workflow | P0 | 3 | US-001 | **yes** |
| US-004 | Installable PWA shell | P0 | 5 | US-001 | no |
| US-005 | Design tokens and base layout | P1 | 3 | US-001 | no |
| US-006 | Configuration and secrets management | P0 | 2 | US-001 | no |
| US-007 | Logging, error handling and health endpoint | P1 | 2 | US-001 | no |
| US-008 | Deployment pipeline and rollback | P0 | 3 | US-002, US-003 | **yes** |
| US-009 | Spike: scheduler tick, KV gate and database wake-up cost | P0 | 3 | US-003, US-008 | **yes** |
| US-010 | Spike: timezone library and DST harness | P1 | 2 | US-001 | no |

**Tasks:**
- US-001: Init repo and workspace layout; Configure TS strict, ESLint, formatter; Add Vitest and sample domain test; Add commit hooks and PR template
- US-002: Author workflow; Add ephemeral Postgres service in CI; Cache dependencies; Protect main branch
- US-003: Provision Neon project; Add Drizzle config and first migration (users stub); Add migration runbook; Add drift check
- US-004: Web manifest and icons; Service worker via Serwist; Offline fallback route; Update prompt UX; Test on Android Chrome, desktop Chrome, iOS Safari (home screen)
- US-005: Define tokens; Build app shell layout and nav; Add a11y lint rules; Add theme toggle
- US-006: Zod env schema (server/public split); Bundle-leak test; Document variables
- US-007: Logger wrapper with redaction; Error boundary and problem+json handler; Health route
- US-008: Connect hosting; Env configuration per environment; Migration-before-deploy ordering; Rollback runbook
- US-009: Worker + cron + KV prototype; HMAC-authenticated /internal/tick; Measure Neon compute with and without gate; Write result into ADR-009
- US-010: Compare Temporal polyfill vs Luxon on fixtures; Create shared fixtures file

**Critical path:** US-003 -> US-008 -> US-009. **Parallelisable:** US-001, US-002, US-004, US-005, US-006, US-007, US-010.

**Deliverables:** Repository and tooling scaffold; Continuous integration pipeline; Database provisioning and migration workflow; Installable PWA shell; Configuration and secrets management; Deployment pipeline and rollback; Spike: scheduler tick, KV gate and database wake-up cost.

**Definition of done (sprint):** Deployed preview URL installs as PWA; CI green on main; migration applied from CI; spike reports committed as ADR updates.

**Testing requirements:** TC-001, TC-002, TC-003, TC-004, TC-005, TC-006, TC-007, TC-073, TC-076, TC-077, TC-081.

**Risks:** TypeScript 7 / Next 16 toolchain mismatch; scheduler spike may invalidate hosting choice.

**Acceptance criteria (sprint):** every story's criteria met; sprint DoD above satisfied; no open P0 defects; demo recorded in project-status.md.

**Content track needed:** none new (CT-001 starts in parallel; see content track in 06).

## Sprint 1 - Identity & isolation (2 weeks, 31 SP)

**Goal:** One authenticated user can onboard; every endpoint is ownership-guarded and proven by an automated isolation suite.

| Story | Title | Pri | SP | Dependencies | Critical path |
|---|---|---|---|---|---|
| US-011 | Register, login, logout | P0 | 5 | US-003, US-006 | **yes** |
| US-012 | Rate limiting and session hardening | P0 | 3 | US-011 | no |
| US-013 | Authorisation guard and repository pattern | P0 | 5 | US-011 | **yes** |
| US-014 | Cross-user isolation test suite | P0 | 5 | US-013 | **yes** |
| US-015 | Profile and settings | P0 | 3 | US-011 | no |
| US-016 | Onboarding flow | P1 | 5 | US-015 | no |
| US-017 | Account recovery without email | P2 | 3 | US-011 | no |
| US-018 | Registration lockdown and owner seed | P1 | 2 | US-011 | no |

**Tasks:**
- US-011: Integrate Better Auth with Drizzle adapter; Auth route handlers; Login/register UI; Session helper for server code
- US-012: Enable auth library limiter with DB storage; Generic limiter middleware; Tests for lockout/backoff
- US-013: Design repository base with required userId; Route wrapper `withAuth`; ESLint restriction on direct db import in routes; Document pattern
- US-014: Seed fixtures; Route manifest + generator; Isolation assertions; CI integration
- US-015: Profile schema and API; Settings UI; Validation (Zod shared)
- US-016: Flow screens; Persistence of step state; Teacher picker (static); Privacy notice step
- US-017: Code generation and storage; Reset flow; Tests
- US-018: Flag and guard; Setup flow; Tests

**Critical path:** US-011 -> US-013 -> US-014. **Parallelisable:** US-012, US-015, US-016, US-017, US-018.

**Deliverables:** Register, login, logout; Rate limiting and session hardening; Authorisation guard and repository pattern; Cross-user isolation test suite; Profile and settings.

**Definition of done (sprint):** Isolation suite covers every user-owned endpoint; no endpoint merged without guard; registration lockdown works.

**Testing requirements:** TC-008, TC-009, TC-010, TC-011, TC-012, TC-013, TC-014, TC-015, TC-016, TC-077.

**Risks:** Better Auth schema/migration friction with Drizzle; rushing authorisation pattern.

**Acceptance criteria (sprint):** every story's criteria met; sprint DoD above satisfied; no open P0 defects; demo recorded in project-status.md.

**Content track needed:** CT-001 (S1-S2 (needs 10 lessons by end S2))

## Sprint 2 - Curriculum & learning engine (no AI) (2 weeks, 31 SP)

**Goal:** User completes curated A1-A2 lessons and exercises, mistakes are captured, and the engine recommends the next activity - with zero AI calls.

| Story | Title | Pri | SP | Dependencies | Critical path |
|---|---|---|---|---|---|
| US-019 | Content schema, validation and seed pipeline | P0 | 5 | US-003, US-001 | **yes** |
| US-020 | Curriculum map and lesson browsing | P0 | 3 | US-019 | no |
| US-021 | Lesson player | P0 | 5 | US-019, US-022 | no |
| US-022 | Exercise engine v1 and deterministic grading | P0 | 5 | US-019 | **yes** |
| US-023 | Attempt events API (idempotent) | P0 | 3 | US-013, US-022 | **yes** |
| US-024 | Mistake capture from exercises | P0 | 2 | US-023 | no |
| US-026 | Skill mastery model | P0 | 3 | US-023 | **yes** |
| US-027 | Learning engine v1 (explainable) | P0 | 5 | US-026, US-020 | **yes** |

**Tasks:**
- US-019: Define content formats; Validator CLI in CI; Seed command; Content versioning rules
- US-020: API for curriculum; Map UI; Progress aggregation
- US-021: Block renderers; Progress events; Variant resolution; Completion summary
- US-022: Exercise component library; Grader module in domain package; Variant/normalisation rules; Unit tests
- US-023: Event table and unique constraint; Batch endpoint; Idempotency tests
- US-024: Mistake schema; Capture on attempt; Dedup by exercise+error type
- US-026: Define formula in domain package; Projection job; Tests with fixtures
- US-027: Rule set and priorities; Decision API; Reason-code UI; Scenario tests

**Critical path:** US-019 -> US-022 -> US-023 -> US-026 -> US-027. **Parallelisable:** US-020, US-021, US-024.

**Deliverables:** Content schema, validation and seed pipeline; Curriculum map and lesson browsing; Lesson player; Exercise engine v1 and deterministic grading; Attempt events API (idempotent); Mistake capture from exercises; Skill mastery model; Learning engine v1 (explainable).

**Definition of done (sprint):** 10 A1 lessons playable end-to-end in airplane mode of the AI (no keys); engine decisions show reason; grading deterministic and unit-tested.

**Testing requirements:** TC-017, TC-018, TC-019, TC-020, TC-021, TC-022, TC-023, TC-024, TC-025, TC-026.

**Risks:** Content volume (critical path); engine rules too naive; exercise-type creep.

**Acceptance criteria (sprint):** every story's criteria met; sprint DoD above satisfied; no open P0 defects; demo recorded in project-status.md.

**Content track needed:** CT-001 (S1-S2 (needs 10 lessons by end S2)); CT-003 (S2-S6); CT-004 (S2-S3); CT-005 (S2-S3)

## Sprint 3 - Placement & exam engine (3 weeks, 37 SP)

**Goal:** Adaptive six-skill placement and weekly/monthly/milestone exams produce a CEFR estimate with confidence and enforce no single-test promotion.

| Story | Title | Pri | SP | Dependencies | Critical path |
|---|---|---|---|---|---|
| US-029 | Question bank schema, versioning and rubrics | P0 | 5 | US-019 | **yes** |
| US-030 | Adaptive placement engine | P0 | 8 | US-029 | **yes** |
| US-031 | Placement test flow (six skills) | P0 | 5 | US-030, US-036 | no |
| US-032 | CEFR estimate with confidence | P0 | 5 | US-030 | **yes** |
| US-033 | Exam engine: weekly, monthly, milestone | P0 | 5 | US-029, US-032 | no |
| US-034 | Rubric self-assessment for writing and speaking (free mode) | P1 | 3 | US-029 | no |
| US-035 | Results and promotion workflow | P0 | 3 | US-032, US-033 | **yes** |
| US-036 | Exercise engine v2: listening, dictation, matching | P0 | 3 | US-022, US-019 | no |

**Tasks:**
- US-029: Schemas; Validation rules; Versioning workflow; Rubric authoring format
- US-030: Algorithm design doc; Implementation; Simulation harness; Parameter tuning
- US-031: Flow UI; Section state machine; Resume logic; Fallback flags
- US-032: Estimator; Confidence model; Result UI; Rule tests
- US-033: Templates; Assembler; Attempt model; Result computation
- US-034: Rubric UI; Objective checker; Weighting rule
- US-035: Rule implementation; Evidence log; Result/promotion UI
- US-036: TTS wrapper; Dictation grader; Matching component

**Critical path:** US-029 -> US-030 -> US-032 -> US-035. **Parallelisable:** US-031, US-033, US-034, US-036.

**Deliverables:** Question bank schema, versioning and rubrics; Adaptive placement engine; Placement test flow (six skills); CEFR estimate with confidence; Exam engine: weekly, monthly, milestone; Results and promotion workflow; Exercise engine v2: listening, dictation, matching.

**Definition of done (sprint):** Placement simulation tests (synthetic learners) recover true level within one CEFR band >= 90% of runs; promotion rule tests green.

**Testing requirements:** TC-027, TC-028, TC-029, TC-030, TC-031, TC-032, TC-033, TC-034, TC-035, TC-036.

**Risks:** Uncalibrated items make estimates wobbly; writing/speaking free-mode scoring is weak; algorithmic complexity.

**Acceptance criteria (sprint):** every story's criteria met; sprint DoD above satisfied; no open P0 defects; demo recorded in project-status.md.

**Content track needed:** CT-002 (S3-S5); CT-004 (S2-S3); CT-005 (S2-S3); CT-006 (S3-S5)

## Sprint 4 - Calendar, attendance & reminders (3 weeks, 35 SP)

**Goal:** Recurring timezone-correct classes, event-derived attendance, recovery lessons and reliable reminders (Push + ICS + in-app).

| Story | Title | Pri | SP | Dependencies | Critical path |
|---|---|---|---|---|---|
| US-037 | Class schedule model and recurrence | P0 | 5 | US-010, US-015 | **yes** |
| US-038 | Calendar UI | P0 | 5 | US-037 | no |
| US-039 | Attendance state machine and events | P0 | 8 | US-037, US-023 | **yes** |
| US-040 | Auto-close and missed detection | P0 | 3 | US-039, US-009 | **yes** |
| US-041 | Recovery lesson for missed classes | P0 | 3 | US-040, US-027 | **yes** |
| US-042 | Web Push subscription and reminders | P0 | 5 | US-009, US-037 | no |
| US-043 | ICS calendar feed and in-app reminder fallback | P1 | 3 | US-037 | no |
| US-044 | Today dashboard and engine v1.1 (attendance and time) | P1 | 3 | US-027, US-039 | no |

**Tasks:**
- US-037: Schema and domain logic; Materialiser job; Fixture tests
- US-038: Calendar components; Edit forms; Conflict warnings
- US-039: State machine in domain package; Event types; Completion calculator; Exhaustive transition tests
- US-040: Tick handler; Catch-up logic; Tests with clock control
- US-041: Recovery builder; Scheduling rule; UI entry
- US-042: Subscribe flow; Sender; Retry/prune; Notification preferences
- US-043: ICS generator; Token management; Banner
- US-044: Dashboard UI; Engine extension; Tests

**Critical path:** US-037 -> US-039 -> US-040 -> US-041. **Parallelisable:** US-038, US-042, US-043, US-044.

**Deliverables:** Class schedule model and recurrence; Calendar UI; Attendance state machine and events; Auto-close and missed detection; Recovery lesson for missed classes; Web Push subscription and reminders.

**Definition of done (sprint):** DST test matrix green; tick measured against Neon free compute budget; every attendance state reachable only via recorded events.

**Testing requirements:** TC-007, TC-025, TC-037, TC-038, TC-039, TC-040, TC-041, TC-042, TC-043, TC-044, TC-045, TC-046.

**Risks:** DST edge cases; iOS push constraints; Neon compute-hour burn from tick; state machine bugs.

**Acceptance criteria (sprint):** every story's criteria met; sprint DoD above satisfied; no open P0 defects; demo recorded in project-status.md.

**Content track needed:** CT-007 (S4-S5); CT-008 (S4-S6)

## Sprint 5 - AI gateway (2 weeks, 30 SP)

**Goal:** Provider-agnostic gateway with fallback chain, encrypted per-user keys, usage meter, cache and verified graceful degradation to free mode.

| Story | Title | Pri | SP | Dependencies | Critical path |
|---|---|---|---|---|---|
| US-045 | Provider interface and OpenAI-compatible client | P0 | 5 | US-013 | **yes** |
| US-046 | Fallback chain, backoff and circuit breaker | P0 | 5 | US-045 | **yes** |
| US-047 | Per-user key vault | P0 | 5 | US-013 | no |
| US-048 | Usage meter and soft limits | P0 | 3 | US-046 | no |
| US-049 | Content cache, pre-generation and free-mode degradation | P0 | 5 | US-046 | **yes** |
| US-050 | Teacher personas and preference settings | P0 | 5 | US-015 | no |
| US-055 | Privacy notice and consent gate | P0 | 2 | US-047 | no |

**Tasks:**
- US-045: Define interface; Generic client; Adapters; Mock server
- US-046: Chain executor; Breaker persistence; Retry policy; Chaos tests
- US-047: Crypto module; Key rotation procedure; CRUD API; Leak tests
- US-048: Usage table; Meter service; Settings UI
- US-049: Cache store; Pre-generation queue; Degradation map; Tests
- US-050: Persona spec files; Settings UI; Persona resolver
- US-055: Notice content; Consent model; Gate in gateway

**Critical path:** US-045 -> US-046 -> US-049. **Parallelisable:** US-047, US-048, US-050, US-055.

**Deliverables:** Provider interface and OpenAI-compatible client; Fallback chain, backoff and circuit breaker; Per-user key vault; Usage meter and soft limits; Content cache, pre-generation and free-mode degradation; Teacher personas and preference settings; Privacy notice and consent gate.

**Definition of done (sprint):** Chaos tests: forced 429/timeout moves to next provider then to free mode; key never present in logs/responses (automated grep test).

**Testing requirements:** TC-026, TC-047, TC-048, TC-049, TC-050, TC-051, TC-052, TC-053.

**Risks:** Free-tier limits/model IDs change; key-handling mistakes; Vercel function time limits for streaming.

**Acceptance criteria (sprint):** every story's criteria met; sprint DoD above satisfied; no open P0 defects; demo recorded in project-status.md.

**Content track needed:** CT-002 (S3-S5); CT-006 (S3-S5); CT-007 (S4-S5)

## Sprint 6 - Teachers, conversation, corrections & voice (2 weeks, 30 SP)

**Goal:** Four teachers hold conversations, corrections flow into the mistake notebook with one shared correction standard, and voice works with fallbacks.

| Story | Title | Pri | SP | Dependencies | Critical path |
|---|---|---|---|---|---|
| US-051 | AI conversation with streaming | P0 | 5 | US-046, US-050 | **yes** |
| US-052 | Correction engine and mistake entries | P0 | 5 | US-051, US-024 | **yes** |
| US-056 | Teacher evaluation harness and guardrails | P0 | 3 | US-052 | no |
| US-053 | Personalised homework | P1 | 3 | US-052, US-027 | no |
| US-054 | Voice: speech recognition and synthesis with fallbacks | P0 | 5 | US-051 | no |
| US-057 | Transcripts, summaries and retention fields | P0 | 3 | US-051 | no |
| US-058 | English diary | P1 | 3 | US-052 | no |
| US-065 | Correction timing modes | P1 | 3 | US-052 | no |

**Tasks:**
- US-051: Chat UI; Prompt builder; Streaming route; Scripted fallback
- US-052: Correction schema and prompt; Persona renderer; Persist to mistakes; Labels
- US-056: Golden set; Runner; Report template
- US-053: Selector; Optional generator; UI
- US-054: Capability detection; STT/TTS wrappers; UI controls; Support matrix doc
- US-057: Summary generator; Retention fields; UI
- US-058: Diary UI; Feedback routing; Tests
- US-065: Mode logic; Report view

**Critical path:** US-051 -> US-052. **Parallelisable:** US-056, US-053, US-054, US-057, US-058, US-065.

**Deliverables:** AI conversation with streaming; Correction engine and mistake entries; Teacher evaluation harness and guardrails; Voice: speech recognition and synthesis with fallbacks; Transcripts, summaries and retention fields.

**Definition of done (sprint):** Golden-set evaluation: correction objects identical across personas; unsupported-browser fallback tested.

**Testing requirements:** TC-053, TC-054, TC-055, TC-056, TC-057, TC-058, TC-059, TC-060, TC-061, TC-072, TC-080.

**Risks:** Persona humour degrading accuracy; Web Speech support gaps; AI correction errors.

**Acceptance criteria (sprint):** every story's criteria met; sprint DoD above satisfied; no open P0 defects; demo recorded in project-status.md.

**Content track needed:** CT-003 (S2-S6); CT-008 (S4-S6)

## Sprint 7 - Vocabulary, SRS, analytics & reports (2 weeks, 27 SP)

**Goal:** Vocabulary notebook with FSRS review, learning engine v2, progress analytics and deterministic monthly reports.

| Story | Title | Pri | SP | Dependencies | Critical path |
|---|---|---|---|---|---|
| US-025 | Vocabulary items and FSRS scheduling core | P0 | 3 | US-019 | **yes** |
| US-059 | Vocabulary notebook | P0 | 3 | US-025 | no |
| US-060 | Spaced repetition review session | P0 | 5 | US-025, US-023 | **yes** |
| US-061 | Learning engine v2 (vocabulary retention and mistake weighting) | P0 | 3 | US-025, US-044 | no |
| US-062 | Progress analytics | P0 | 5 | US-026, US-039 | no |
| US-063 | Monthly report | P1 | 5 | US-062, US-033 | no |
| US-064 | Mistake notebook review mode | P1 | 3 | US-024, US-025 | no |

**Tasks:**
- US-025: Vocabulary schema; Scheduler wrapper; Reference tests
- US-059: Notebook UI; Add-from-source actions; Search
- US-060: Queue builder; Review UI; Offline events
- US-061: Rules extension; Scenario tests
- US-062: Projections; Chart components; Reconciliation tests
- US-063: Report builder; Template; Storage
- US-064: Review integration; UI

**Critical path:** US-025 -> US-060. **Parallelisable:** US-059, US-061, US-062, US-063, US-064.

**Deliverables:** Vocabulary items and FSRS scheduling core; Vocabulary notebook; Spaced repetition review session; Learning engine v2 (vocabulary retention and mistake weighting); Progress analytics.

**Definition of done (sprint):** Review scheduling matches ts-fsrs reference outputs; report numbers reconcile with raw events.

**Testing requirements:** TC-025, TC-062, TC-063, TC-064, TC-065, TC-066, TC-067.

**Risks:** Analytics scope creep; FSRS parameter assumptions.

**Acceptance criteria (sprint):** every story's criteria met; sprint DoD above satisfied; no open P0 defects; demo recorded in project-status.md.

**Content track needed:** none new (CT-001 starts in parallel; see content track in 06).

## Sprint 8 - Offline hardening, data rights & release (2 weeks, 32 SP)

**Goal:** Offline-first exercises proven under duplicate/partial sync; export, deletion and retention verified; backup restored once; release.

| Story | Title | Pri | SP | Dependencies | Critical path |
|---|---|---|---|---|---|
| US-067 | Sync hardening and conflict policy | P0 | 5 | US-023 | **yes** |
| US-068 | Offline content caching strategy | P0 | 5 | US-004, US-021 | no |
| US-069 | Account data export | P0 | 3 | US-013 | no |
| US-070 | Account deletion and retention job | P0 | 5 | US-069 | **yes** |
| US-071 | Accessibility audit and fixes | P1 | 3 | US-005 | no |
| US-072 | Security review and hardening | P0 | 3 | US-014, US-047 | no |
| US-073 | Backup automation and restore drill | P0 | 3 | US-003 | **yes** |
| US-066 | Optional Groq Whisper speech-to-text | P2 | 3 | US-047, US-054 | no |
| US-074 | Release checklist, user guide and final audit | P0 | 2 | US-073, US-072 | no |

**Tasks:**
- US-067: Outbox; Server batch handler; Conflict rules; Fault tests
- US-068: Prefetch policy; Cache versioning; Quota UX
- US-069: Exporter; Schema doc; Test: coverage of all tables
- US-070: Cascade design; Deletion job; Retention job; Scan test
- US-071: Automated audit; Manual pass; Fix blockers
- US-072: Review checklist; Headers/CSP; Dependency audit
- US-073: Backup workflow; Encryption; Restore drill
- US-066: Adapter; Limits guard; Tests
- US-074: Docs; Final audit run; Tag

**Critical path:** US-067 -> US-070 -> US-073. **Parallelisable:** US-068, US-069, US-071, US-072, US-066, US-074.

**Deliverables:** Sync hardening and conflict policy; Offline content caching strategy; Account data export; Account deletion and retention job; Security review and hardening; Backup automation and restore drill; Release checklist, user guide and final audit.

**Definition of done (sprint):** Restore drill passed; deletion leaves zero user rows (automated check); a11y audit blockers closed; release checklist signed.

**Testing requirements:** TC-059, TC-064, TC-068, TC-069, TC-070, TC-071, TC-072, TC-073, TC-074, TC-075, TC-076, TC-078, TC-079.

**Risks:** Sync edge cases; deletion cascade gaps; late a11y findings.

**Acceptance criteria (sprint):** every story's criteria met; sprint DoD above satisfied; no open P0 defects; demo recorded in project-status.md.

**Content track needed:** none new (CT-001 starts in parallel; see content track in 06).

## Overall critical path

`US-003 -> US-008 -> US-011 -> US-013 -> US-014 -> US-019 -> US-022 -> US-023 -> US-026 -> US-027 -> US-029 -> US-030 -> US-032 -> US-035 -> US-037 -> US-039 -> US-040 -> US-041 -> US-045 -> US-046 -> US-049 -> US-051 -> US-052 -> US-067 -> US-070 -> US-074`

The **content track** (CT-001, CT-004, CT-005) runs in parallel and gates Sprint 2 and 3: if 10 A1 lessons and the first placement pool are not ready, the sprint demo fails even if all code is done.