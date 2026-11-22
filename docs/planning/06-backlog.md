# 06 - Product Backlog

Hierarchy: **Initiative -> Epic -> Feature -> User Story -> Task**. Priorities P0 (must for MVP) to P3 (nice). Estimates are story points (SP, 1 SP ~ half a focused day, includes tests and docs). Content work is estimated separately in content-days (see Epic E11).

## Counts

- Initiatives: 2 (INIT-1 MVP, INIT-2 post-MVP)
- Epics: 12
- Features: 26
- User stories: 73 engineering + 8 content stories = 81
- Tasks: 247 engineering tasks
- **Total tickets (initiatives+epics+features+stories+tasks): 368**
- Story points: 282 SP (engineering) across Sprint 0-8

## INIT-1 - Baka English Academy MVP (zero-cost PWA)


### Epic E01 - Platform foundation


#### Feature F-01 - Platform foundation (repo, CI, DB, PWA shell, deploy)

**US-001 - Repository and tooling scaffold** | P0 | 3 SP | Sprint 0 | Deps: none

- Description: As a developer, I want a strict-TypeScript repository with lint, format, test runner and a shared domain package, so that every later change is checked the same way.
- Business value: Every later change is checked the same way.
- Acceptance criteria:
  - `pnpm typecheck`, lint and unit test commands pass on a clean checkout
  - Folder structure matches 09-standards.md
  - Domain package importable from client and server without duplicating code
- Tasks: T-001.1 Init repo and workspace layout; T-001.2 Configure TS strict, ESLint, formatter; T-001.3 Add Vitest and sample domain test; T-001.4 Add commit hooks and PR template
- Technical notes: Pin exact versions verified on 2026-11-20 (see 03-architecture.md).
- Tests: TC-001, TC-077

**US-002 - Continuous integration pipeline** | P0 | 3 SP | Sprint 0 | Deps: US-001

- Description: As a developer, I want CI running typecheck, lint, unit tests, build and migration check on every PR, so that broken changes never reach main.
- Business value: Broken changes never reach main.
- Acceptance criteria:
  - PR fails when any check fails
  - Migrations are applied to a throwaway DB in CI
  - Pipeline total time <= 10 min
- Tasks: T-002.1 Author workflow; T-002.2 Add ephemeral Postgres service in CI; T-002.3 Cache dependencies; T-002.4 Protect main branch
- Technical notes: GitHub Actions minutes for private repos must be verified; public repo or Actions-light fallback documented.
- Tests: TC-001

**US-003 - Database provisioning and migration workflow** | P0 | 3 SP | Sprint 0 | Deps: US-001

- Description: As a developer, I want a free Postgres database with Drizzle versioned migrations, so that schema changes are reproducible and reversible.
- Business value: Schema changes are reproducible and reversible.
- Acceptance criteria:
  - Fresh DB reaches current schema with one command
  - Down/forward strategy documented
  - Schema drift check runs in CI
- Tasks: T-003.1 Provision Neon project; T-003.2 Add Drizzle config and first migration (users stub); T-003.3 Add migration runbook; T-003.4 Add drift check
- Technical notes: Neon Free: 0.5 GB, 100 CU-hours per project per month, compute suspends at limit.
- Tests: TC-002

**US-005 - Design tokens and base layout** | P1 | 3 SP | Sprint 0 | Deps: US-001

- Description: As a user, I want a consistent, accessible interface, so that the app is comfortable to use daily.
- Business value: The app is comfortable to use daily.
- Acceptance criteria:
  - Light/dark tokens meet 4.5:1 contrast
  - Layout works from 360 px to 1440 px
  - Focus rings visible on every interactive element
- Tasks: T-005.1 Define tokens; T-005.2 Build app shell layout and nav; T-005.3 Add a11y lint rules; T-005.4 Add theme toggle
- Tests: TC-073

**US-006 - Configuration and secrets management** | P0 | 2 SP | Sprint 0 | Deps: US-001

- Description: As a developer, I want validated environment configuration, so that misconfiguration fails fast and secrets never reach the client.
- Business value: Misconfiguration fails fast and secrets never reach the client.
- Acceptance criteria:
  - App refuses to start with missing/invalid env vars
  - Server-only vars are not present in client bundle (automated check)
  - `.env.example` lists every variable
- Tasks: T-006.1 Zod env schema (server/public split); T-006.2 Bundle-leak test; T-006.3 Document variables
- Tests: TC-004

**US-007 - Logging, error handling and health endpoint** | P1 | 2 SP | Sprint 0 | Deps: US-001

- Description: As a developer, I want structured logs with request IDs, a global error boundary and a health endpoint, so that failures are diagnosable without leaking data.
- Business value: Failures are diagnosable without leaking data.
- Acceptance criteria:
  - Every request has a request id in logs
  - Logs redact secrets and message bodies
  - /api/v1/health reports app and DB status
- Tasks: T-007.1 Logger wrapper with redaction; T-007.2 Error boundary and problem+json handler; T-007.3 Health route
- Tests: TC-081

**US-008 - Deployment pipeline and rollback** | P0 | 3 SP | Sprint 0 | Deps: US-002, US-003

- Description: As a developer, I want automatic preview and production deploys with a documented rollback, so that releases are low-risk.
- Business value: Releases are low-risk.
- Acceptance criteria:
  - Preview deploy per PR
  - Production deploy from main after green CI
  - Rollback executed once in a drill and timed <= 10 min
- Tasks: T-008.1 Connect hosting; T-008.2 Env configuration per environment; T-008.3 Migration-before-deploy ordering; T-008.4 Rollback runbook
- Technical notes: Vercel Hobby is restricted to non-commercial use (acceptable for personal use).
- Tests: TC-005


#### Feature F-23 - Offline & sync

**US-004 - Installable PWA shell** | P0 | 5 SP | Sprint 0 | Deps: US-001

- Description: As a user, I want to install the app on my phone and desktop and open it offline, so that I can study anywhere.
- Business value: I can study anywhere.
- Acceptance criteria:
  - Lighthouse PWA installability checks pass
  - Offline fallback page renders when network is down
  - Service worker update flow does not strand old clients
- Tasks: T-004.1 Web manifest and icons; T-004.2 Service worker via Serwist; T-004.3 Offline fallback route; T-004.4 Update prompt UX; T-004.5 Test on Android Chrome, desktop Chrome, iOS Safari (home screen)
- Technical notes: iOS Web Push requires home-screen install.
- Tests: TC-003, TC-076


### Epic E02 - Identity, profile & isolation


#### Feature F-02 - Authentication & sessions

**US-011 - Register, login, logout** | P0 | 5 SP | Sprint 1 | Deps: US-003, US-006

- Description: As a user, I want to create an account and sign in securely, so that my learning data is mine.
- Business value: My learning data is mine.
- Acceptance criteria:
  - Email+password registration/login/logout work
  - Sessions are httpOnly, Secure, SameSite=Lax cookies
  - Passwords hashed by the auth library; no plaintext in logs
- Tasks: T-011.1 Integrate Better Auth with Drizzle adapter; T-011.2 Auth route handlers; T-011.3 Login/register UI; T-011.4 Session helper for server code
- Technical notes: Email verification disabled in MVP (no free email dependency); see US-017.
- Tests: TC-008

**US-012 - Rate limiting and session hardening** | P0 | 3 SP | Sprint 1 | Deps: US-011

- Description: As a user, I want brute-force protection and safe sessions, so that my account resists attacks.
- Business value: My account resists attacks.
- Acceptance criteria:
  - Auth endpoints limited per IP+identifier
  - Sensitive API routes limited per user
  - Limiter state stored in the database (no paid service)
- Tasks: T-012.1 Enable auth library limiter with DB storage; T-012.2 Generic limiter middleware; T-012.3 Tests for lockout/backoff
- Tests: TC-009

**US-017 - Account recovery without email** | P2 | 3 SP | Sprint 1 | Deps: US-011

- Description: As a user, I want recovery codes, so that I can regain access with no email service.
- Business value: I can regain access with no email service.
- Acceptance criteria:
  - 10 one-time codes generated, hashed at rest, shown once
  - Using a code resets the password and invalidates it
  - Regeneration invalidates old codes
- Tasks: T-017.1 Code generation and storage; T-017.2 Reset flow; T-017.3 Tests
- Tests: TC-015

**US-018 - Registration lockdown and owner seed** | P1 | 2 SP | Sprint 1 | Deps: US-011

- Description: As a owner, I want to disable open registration after creating my account, so that strangers cannot use my free quotas.
- Business value: Strangers cannot use my free quotas.
- Acceptance criteria:
  - Config flag disables registration endpoint (404/403)
  - First user can be created via guarded setup step
  - Documented in setup guide
- Tasks: T-018.1 Flag and guard; T-018.2 Setup flow; T-018.3 Tests
- Tests: TC-016


#### Feature F-04 - Ownership & isolation

**US-013 - Authorisation guard and repository pattern** | P0 | 5 SP | Sprint 1 | Deps: US-011

- Description: As a developer, I want a single enforced ownership check in the data layer, so that no route can forget to scope by owner.
- Business value: No route can forget to scope by owner.
- Acceptance criteria:
  - All DB reads/writes for user-owned tables go through owner-scoped repositories
  - Lint rule or test prevents direct table access from route handlers
  - Unauthenticated requests receive 401; foreign-owner access receives 404
- Tasks: T-013.1 Design repository base with required userId; T-013.2 Route wrapper `withAuth`; T-013.3 ESLint restriction on direct db import in routes; T-013.4 Document pattern
- Technical notes: Return 404 (not 403) for foreign rows to avoid existence leaks.
- Tests: TC-010, TC-077

**US-014 - Cross-user isolation test suite** | P0 | 5 SP | Sprint 1 | Deps: US-013

- Description: As a QA engineer, I want an automated suite that attacks every endpoint as a second user, so that isolation regressions are caught in CI.
- Business value: Isolation regressions are caught in CI.
- Acceptance criteria:
  - Two seeded users; every user-owned endpoint tested for read/update/delete by the other user
  - Suite fails if a new route is not registered in the isolation manifest
  - Runs in CI on every PR
- Tasks: T-014.1 Seed fixtures; T-014.2 Route manifest + generator; T-014.3 Isolation assertions; T-014.4 CI integration
- Tests: TC-011, TC-012


#### Feature F-03 - Profile, settings & onboarding

**US-015 - Profile and settings** | P0 | 3 SP | Sprint 1 | Deps: US-011

- Description: As a user, I want to set timezone, UK/US English, goals and weekly availability, so that the academy fits my life.
- Business value: The academy fits my life.
- Acceptance criteria:
  - IANA timezone validated and stored; UTC used for instants
  - Settings changes versioned (optimistic concurrency)
  - Defaults documented
- Tasks: T-015.1 Profile schema and API; T-015.2 Settings UI; T-015.3 Validation (Zod shared)
- Tests: TC-013

**US-016 - Onboarding flow** | P1 | 5 SP | Sprint 1 | Deps: US-015

- Description: As a new user, I want a short guided setup, so that I start learning within five minutes.
- Business value: I start learning within five minutes.
- Acceptance criteria:
  - Onboarding captures goal, availability, teacher, privacy acknowledgement
  - Can be resumed and skipped to defaults
  - Ends at placement intro or lesson 1
- Tasks: T-016.1 Flow screens; T-016.2 Persistence of step state; T-016.3 Teacher picker (static); T-016.4 Privacy notice step
- Tests: TC-014


### Epic E03 - Curriculum & learning engine


#### Feature F-26 - Content pipeline

**US-019 - Content schema, validation and seed pipeline** | P0 | 5 SP | Sprint 2 | Deps: US-003, US-001

- Description: As a content author, I want validated, versioned content files seeded reproducibly, so that curated lessons are safe to ship.
- Business value: Curated lessons are safe to ship.
- Acceptance criteria:
  - Zod schemas for curriculum, module, lesson, exercise, vocabulary
  - Invalid content fails CI with file/line errors
  - Seeding is idempotent and content version is recorded
- Tasks: T-019.1 Define content formats; T-019.2 Validator CLI in CI; T-019.3 Seed command; T-019.4 Content versioning rules
- Tests: TC-017, TC-018


#### Feature F-05 - Curriculum & lessons

**US-020 - Curriculum map and lesson browsing** | P0 | 3 SP | Sprint 2 | Deps: US-019

- Description: As a learner, I want to see modules and lessons by CEFR level with progress, so that I know where I am.
- Business value: I know where I am.
- Acceptance criteria:
  - A1 and A2 modules listed with completion %
  - Locked/unlocked states follow engine rules
  - Empty and error states implemented
- Tasks: T-020.1 API for curriculum; T-020.2 Map UI; T-020.3 Progress aggregation
- Tests: TC-019

**US-021 - Lesson player** | P0 | 5 SP | Sprint 2 | Deps: US-019, US-022

- Description: As a learner, I want to study a lesson (explanation, examples, exercises) step by step, so that I learn effectively.
- Business value: I learn effectively.
- Acceptance criteria:
  - Lesson blocks render with keyboard/screen-reader support
  - Progress saved after each block
  - UK/US spelling variants applied from settings
- Tasks: T-021.1 Block renderers; T-021.2 Progress events; T-021.3 Variant resolution; T-021.4 Completion summary
- Tests: TC-020, TC-026


#### Feature F-06 - Exercise engine & attempts

**US-022 - Exercise engine v1 and deterministic grading** | P0 | 5 SP | Sprint 2 | Deps: US-019

- Description: As a learner, I want multiple-choice, gap-fill, typed answer and reorder exercises with instant feedback, so that I practise actively.
- Business value: I practise actively.
- Acceptance criteria:
  - Four exercise types render and grade without network
  - Grading functions pure and unit-tested including accepted variants
  - Each wrong answer links a stored explanation
- Tasks: T-022.1 Exercise component library; T-022.2 Grader module in domain package; T-022.3 Variant/normalisation rules; T-022.4 Unit tests
- Technical notes: Types: mcq, gap_fill, typed, reorder. Listening/matching arrive in US-036.
- Tests: TC-021

**US-023 - Attempt events API (idempotent)** | P0 | 3 SP | Sprint 2 | Deps: US-013, US-022

- Description: As a developer, I want exercise attempts recorded as events with client-generated IDs, so that retries and offline replays never duplicate data.
- Business value: Retries and offline replays never duplicate data.
- Acceptance criteria:
  - POST of the same clientEventId twice stores one attempt
  - Event schema versioned
  - Ownership enforced
- Tasks: T-023.1 Event table and unique constraint; T-023.2 Batch endpoint; T-023.3 Idempotency tests
- Technical notes: Same endpoint later carries offline sync (US-067).
- Tests: TC-022

**US-036 - Exercise engine v2: listening, dictation, matching** | P0 | 3 SP | Sprint 3 | Deps: US-022, US-019

- Description: As a learner, I want listening, dictation and matching exercises, so that I train all skills.
- Business value: I train all skills.
- Acceptance criteria:
  - Listening via speechSynthesis with replay limit and transcript fallback
  - Dictation graded with tolerance rules
  - Matching accessible by keyboard
- Tasks: T-036.1 TTS wrapper; T-036.2 Dictation grader; T-036.3 Matching component
- Technical notes: TTS voice quality varies by OS; documented in 03-architecture.md.
- Tests: TC-030, TC-036


#### Feature F-07 - Learning engine

**US-026 - Skill mastery model** | P0 | 3 SP | Sprint 2 | Deps: US-023

- Description: As a learner, I want per-skill mastery scores from my results, so that recommendations reflect my real strengths.
- Business value: Recommendations reflect my real strengths.
- Acceptance criteria:
  - Mastery per skill updated from attempts with documented formula
  - Recency weighting configurable
  - Recomputable from raw events
- Tasks: T-026.1 Define formula in domain package; T-026.2 Projection job; T-026.3 Tests with fixtures
- Tests: TC-024

**US-027 - Learning engine v1 (explainable)** | P0 | 5 SP | Sprint 2 | Deps: US-026, US-020

- Description: As a learner, I want a recommended next activity with a stated reason, so that I never wonder what to study.
- Business value: I never wonder what to study.
- Acceptance criteria:
  - Engine uses level, skill mastery and repeated mistakes
  - Every recommendation returns reason codes shown in UI
  - Pure function, deterministic, no AI
- Tasks: T-027.1 Rule set and priorities; T-027.2 Decision API; T-027.3 Reason-code UI; T-027.4 Scenario tests
- Technical notes: v1.1 adds attendance and time (US-044); v2 adds vocabulary retention (US-061).
- Tests: TC-025, TC-026

**US-044 - Today dashboard and engine v1.1 (attendance and time)** | P1 | 3 SP | Sprint 4 | Deps: US-027, US-039

- Description: As a learner, I want a daily plan that fits my schedule and time, so that I always know today's task.
- Business value: I always know today's task.
- Acceptance criteria:
  - Dashboard shows next class, recommended activity, due reviews placeholder
  - Engine considers attendance streak and available minutes
  - All states have loading/empty/error views
- Tasks: T-044.1 Dashboard UI; T-044.2 Engine extension; T-044.3 Tests
- Tests: TC-025

**US-061 - Learning engine v2 (vocabulary retention and mistake weighting)** | P0 | 3 SP | Sprint 7 | Deps: US-025, US-044

- Description: As a learner, I want recommendations that include vocabulary and repeated mistakes, so that my plan targets real gaps.
- Business value: My plan targets real gaps.
- Acceptance criteria:
  - Engine includes retention risk and repeat-mistake weighting
  - Reason codes extended
  - Regression tests keep v1 scenarios stable
- Tasks: T-061.1 Rules extension; T-061.2 Scenario tests
- Tests: TC-025


### Epic E04 - Placement & exams


#### Feature F-10 - Exam engine

**US-029 - Question bank schema, versioning and rubrics** | P0 | 5 SP | Sprint 3 | Deps: US-019

- Description: As a content author, I want versioned questions with CEFR tags, skill, difficulty and rubrics, so that assessments are auditable.
- Business value: Assessments are auditable.
- Acceptance criteria:
  - Question versions immutable once used in an attempt
  - Rubric schema for writing and speaking with level descriptors
  - Provisional difficulty and calibration fields present
- Tasks: T-029.1 Schemas; T-029.2 Validation rules; T-029.3 Versioning workflow; T-029.4 Rubric authoring format
- Tests: TC-027

**US-033 - Exam engine: weekly, monthly, milestone** | P0 | 5 SP | Sprint 3 | Deps: US-029, US-032

- Description: As a learner, I want scheduled exams assembled from banks, so that I can measure progress regularly.
- Business value: I can measure progress regularly.
- Acceptance criteria:
  - Weekly (~15-20 min), monthly (~45 min), milestone exam templates defined
  - Assembly avoids recently seen versions
  - Exam attempts immutable after submit
- Tasks: T-033.1 Templates; T-033.2 Assembler; T-033.3 Attempt model; T-033.4 Result computation
- Tests: TC-034

**US-034 - Rubric self-assessment for writing and speaking (free mode)** | P1 | 3 SP | Sprint 3 | Deps: US-029

- Description: As a learner, I want to score my writing/speaking against a rubric with model answers and automatic objective checks, so that assessment works without AI.
- Business value: Assessment works without AI.
- Acceptance criteria:
  - Rubric UI with level descriptors and model answers
  - Objective checks (length, required vocabulary coverage) computed locally
  - Scores flagged 'self-assessed' and weighted lower
- Tasks: T-034.1 Rubric UI; T-034.2 Objective checker; T-034.3 Weighting rule
- Tests: TC-032, TC-035


#### Feature F-08 - Placement test

**US-030 - Adaptive placement engine** | P0 | 8 SP | Sprint 3 | Deps: US-029

- Description: As a learner, I want a test that adapts to my answers, so that it is short but informative.
- Business value: It is short but informative.
- Acceptance criteria:
  - Staircase algorithm per skill with stop rule (max items, min confidence)
  - Simulation: synthetic learners placed within +/-1 band in >= 90% of 1000 runs
  - Engine is model-independent and deterministic given a seed
- Tasks: T-030.1 Algorithm design doc; T-030.2 Implementation; T-030.3 Simulation harness; T-030.4 Parameter tuning
- Tests: TC-028

**US-031 - Placement test flow (six skills)** | P0 | 5 SP | Sprint 3 | Deps: US-030, US-036

- Description: As a learner, I want to take grammar, vocabulary, reading, listening, writing and speaking sections with pause/resume, so that I can be assessed accurately.
- Business value: I can be assessed accurately.
- Acceptance criteria:
  - Sections can be taken across sessions
  - Listening works with TTS and shows transcript toggle for accessibility rules
  - Speaking supports typed fallback and is flagged lower confidence
- Tasks: T-031.1 Flow UI; T-031.2 Section state machine; T-031.3 Resume logic; T-031.4 Fallback flags
- Tests: TC-029, TC-030


#### Feature F-09 - CEFR estimate & promotion

**US-032 - CEFR estimate with confidence** | P0 | 5 SP | Sprint 3 | Deps: US-030

- Description: As a learner, I want an estimated level per skill and overall with a confidence value, so that I understand what the result means.
- Business value: I understand what the result means.
- Acceptance criteria:
  - Output includes per-skill level, confidence 0-1, and 'estimated, not certified' label
  - Single test never changes official level (rule enforced in domain package)
  - Confidence reduced when writing/speaking unverified
- Tasks: T-032.1 Estimator; T-032.2 Confidence model; T-032.3 Result UI; T-032.4 Rule tests
- Tests: TC-031, TC-032

**US-035 - Results and promotion workflow** | P0 | 3 SP | Sprint 3 | Deps: US-032, US-033

- Description: As a learner, I want promotion only after repeated evidence, so that my level reflects real ability.
- Business value: My level reflects real ability.
- Acceptance criteria:
  - Promotion requires >= 2 independent assessments in different weeks and confidence >= 0.7
  - Weakest-skill rule documented and tested
  - Promotion decision shows its evidence
- Tasks: T-035.1 Rule implementation; T-035.2 Evidence log; T-035.3 Result/promotion UI
- Tests: TC-031, TC-033


### Epic E05 - Calendar, attendance & reminders


#### Feature F-13 - Reminders & Web Push

**US-009 - Spike: scheduler tick, KV gate and database wake-up cost** | P0 | 3 SP | Sprint 0 | Deps: US-003, US-008

- Description: As a developer, I want evidence that reminders can fire on time on free plans without exhausting the database, so that the reminder architecture is proven before it is built.
- Business value: The reminder architecture is proven before it is built.
- Acceptance criteria:
  - Cloudflare Worker cron fires every minute against a stub endpoint
  - Tick that finds nothing due does not open a DB connection (KV gate) - measured over 48 h
  - Projected Neon compute <= 60 CU-hours/month documented
- Tasks: T-009.1 Worker + cron + KV prototype; T-009.2 HMAC-authenticated /internal/tick; T-009.3 Measure Neon compute with and without gate; T-009.4 Write result into ADR-009
- Technical notes: Vercel Hobby cron runs once/day with +/-59 min precision; Neon scales to zero after 5 min idle, so a naive minute-tick would keep it always on.
- Tests: TC-006

**US-042 - Web Push subscription and reminders** | P0 | 5 SP | Sprint 4 | Deps: US-009, US-037

- Description: As a learner, I want a push reminder 15 minutes before class, so that I show up.
- Business value: I show up.
- Acceptance criteria:
  - VAPID keys server-side; subscription stored per device
  - Reminder sent once per session per device (idempotent)
  - Expired subscriptions pruned on 404/410
- Tasks: T-042.1 Subscribe flow; T-042.2 Sender; T-042.3 Retry/prune; T-042.4 Notification preferences
- Technical notes: iOS requires installed PWA.
- Tests: TC-045

**US-043 - ICS calendar feed and in-app reminder fallback** | P1 | 3 SP | Sprint 4 | Deps: US-037

- Description: As a learner, I want a subscribable calendar feed and in-app banners, so that reminders work even where push fails.
- Business value: Reminders work even where push fails.
- Acceptance criteria:
  - Secret-token ICS feed lists upcoming sessions with VALARM 15 min
  - Token revocable
  - In-app banner shows next class and missed push state
- Tasks: T-043.1 ICS generator; T-043.2 Token management; T-043.3 Banner
- Tests: TC-046


#### Feature F-11 - Class calendar & recurrence

**US-010 - Spike: timezone library and DST harness** | P1 | 2 SP | Sprint 0 | Deps: US-001

- Description: As a developer, I want a chosen date library and a DST fixture matrix, so that recurrence logic is trustworthy.
- Business value: Recurrence logic is trustworthy.
- Acceptance criteria:
  - Fixtures for spring-forward gap, fall-back overlap, tz change, leap day
  - Library decision recorded as ADR-011 update
- Tasks: T-010.1 Compare Temporal polyfill vs Luxon on fixtures; T-010.2 Create shared fixtures file
- Technical notes: Versions to verify at spike time.
- Tests: TC-007

**US-037 - Class schedule model and recurrence** | P0 | 5 SP | Sprint 4 | Deps: US-010, US-015

- Description: As a learner, I want recurring classes in my local time, so that they stay at the same wall-clock time across DST.
- Business value: They stay at the same wall-clock time across DST.
- Acceptance criteria:
  - Recurrence stored as local time + IANA tz; sessions materialised 8 weeks ahead in UTC
  - DST gap/overlap rules pass fixture matrix
  - Changing timezone triggers regeneration of future sessions
- Tasks: T-037.1 Schema and domain logic; T-037.2 Materialiser job; T-037.3 Fixture tests
- Tests: TC-007, TC-037, TC-038

**US-038 - Calendar UI** | P0 | 5 SP | Sprint 4 | Deps: US-037

- Description: As a learner, I want week and month calendar views with create/edit/skip/reschedule, so that I manage classes quickly.
- Business value: I manage classes quickly.
- Acceptance criteria:
  - Create recurring and one-off classes
  - Reschedule creates state 'rescheduled' link, not deletion
  - Keyboard and screen-reader accessible
- Tasks: T-038.1 Calendar components; T-038.2 Edit forms; T-038.3 Conflict warnings
- Tests: TC-039


#### Feature F-12 - Attendance & recovery

**US-039 - Attendance state machine and events** | P0 | 8 SP | Sprint 4 | Deps: US-037, US-023

- Description: As a learner, I want attendance computed from what I actually did, so that records are honest.
- Business value: Records are honest.
- Acceptance criteria:
  - Nine states implemented; transitions only via recorded events
  - Opening a lesson never marks attendance
  - Defaults: check-in required, grace 10 min, 70% completion, all configurable
- Tasks: T-039.1 State machine in domain package; T-039.2 Event types; T-039.3 Completion calculator; T-039.4 Exhaustive transition tests
- Tests: TC-040, TC-041, TC-042

**US-040 - Auto-close and missed detection** | P0 | 3 SP | Sprint 4 | Deps: US-039, US-009

- Description: As a learner, I want unattended classes closed correctly, so that attendance statistics stay accurate.
- Business value: Attendance statistics stay accurate.
- Acceptance criteria:
  - Tick closes sessions after window as missed/incomplete exactly once
  - Idempotent under repeated tick
  - Late tick (outage) catches up without duplicates
- Tasks: T-040.1 Tick handler; T-040.2 Catch-up logic; T-040.3 Tests with clock control
- Tests: TC-043

**US-041 - Recovery lesson for missed classes** | P0 | 3 SP | Sprint 4 | Deps: US-040, US-027

- Description: As a learner, I want an automatic recovery lesson, so that I do not fall behind.
- Business value: I do not fall behind.
- Acceptance criteria:
  - Missed class creates a recovery lesson from the same objectives within 7 days
  - No AI call required
  - Recovery attendance recorded separately from original
- Tasks: T-041.1 Recovery builder; T-041.2 Scheduling rule; T-041.3 UI entry
- Tests: TC-044


### Epic E06 - AI gateway


#### Feature F-14 - AI gateway

**US-045 - Provider interface and OpenAI-compatible client** | P0 | 5 SP | Sprint 5 | Deps: US-013

- Description: As a developer, I want one provider interface with adapters selected by configuration, so that switching provider is a base URL and key change.
- Business value: Switching provider is a base URL and key change.
- Acceptance criteria:
  - Interface covers chat (stream and non-stream) and transcription
  - Adapters: Gemini, Groq, OpenRouter, generic OpenAI-compatible; Cloudflare via dedicated adapter
  - Contract tests run against a mock server
- Tasks: T-045.1 Define interface; T-045.2 Generic client; T-045.3 Adapters; T-045.4 Mock server
- Technical notes: Verify Gemini OpenAI-compatible base URL and model IDs during implementation (not verified in this phase).
- Tests: TC-047

**US-046 - Fallback chain, backoff and circuit breaker** | P0 | 5 SP | Sprint 5 | Deps: US-045

- Description: As a learner, I want automatic failover when a provider is rate-limited or down, so that conversation continues.
- Business value: Conversation continues.
- Acceptance criteria:
  - Ordered chain per user; HTTP 429/5xx/timeouts move on with exponential backoff and jitter
  - Breaker state persisted with cooldown (honours retry-after)
  - All-exhausted returns a typed 'free mode' result
- Tasks: T-046.1 Chain executor; T-046.2 Breaker persistence; T-046.3 Retry policy; T-046.4 Chaos tests
- Tests: TC-048

**US-047 - Per-user key vault** | P0 | 5 SP | Sprint 5 | Deps: US-013

- Description: As a learner, I want to store my provider keys safely, so that nobody else can read them.
- Business value: Nobody else can read them.
- Acceptance criteria:
  - Keys encrypted AES-256-GCM with versioned master key from env
  - API never returns keys (last 4 only)
  - Automated test proves keys absent from logs, responses and client bundle
- Tasks: T-047.1 Crypto module; T-047.2 Key rotation procedure; T-047.3 CRUD API; T-047.4 Leak tests
- Tests: TC-049

**US-048 - Usage meter and soft limits** | P0 | 3 SP | Sprint 5 | Deps: US-046

- Description: As a learner, I want to see daily AI usage and set soft limits, so that I stay within free quotas.
- Business value: I stay within free quotas.
- Acceptance criteria:
  - Usage recorded per provider/model/day with provider-specific reset rule
  - Soft limit blocks non-essential calls before provider limit
  - UI shows used/limit and next reset
- Tasks: T-048.1 Usage table; T-048.2 Meter service; T-048.3 Settings UI
- Technical notes: Gemini daily limits reset at midnight Pacific; Groq daily windows are UTC-based per docs - make configurable.
- Tests: TC-050

**US-049 - Content cache, pre-generation and free-mode degradation** | P0 | 5 SP | Sprint 5 | Deps: US-046

- Description: As a learner, I want generated content stored and reused, so that I rarely spend live calls.
- Business value: I rarely spend live calls.
- Acceptance criteria:
  - Cache key = template version + parameters hash; hit avoids provider call
  - Pre-generation job uses idle quota with a daily budget
  - With zero providers every feature has a defined free-mode behaviour (see audit matrix)
- Tasks: T-049.1 Cache store; T-049.2 Pre-generation queue; T-049.3 Degradation map; T-049.4 Tests
- Tests: TC-026, TC-048, TC-051


#### Feature F-25 - Privacy notices & consent

**US-055 - Privacy notice and consent gate** | P0 | 2 SP | Sprint 5 | Deps: US-047

- Description: As a learner, I want to understand which providers may use my text, so that I decide what to send.
- Business value: I decide what to send.
- Acceptance criteria:
  - Per-provider notice with data-use summary and date verified
  - AI calls blocked until consent recorded for that provider
  - Consent revocable
- Tasks: T-055.1 Notice content; T-055.2 Consent model; T-055.3 Gate in gateway
- Technical notes: Gemini free tier content may be used to improve Google products (per provider terms).
- Tests: TC-052


### Epic E07 - Teachers, conversation & voice


#### Feature F-15 - Teacher personas & preferences

**US-050 - Teacher personas and preference settings** | P0 | 5 SP | Sprint 5 | Deps: US-015

- Description: As a learner, I want to choose among Baka, Milo, Arthur, Viktor and tune behaviour, so that lessons feel right for me.
- Business value: Lessons feel right for me.
- Acceptance criteria:
  - Settings: default teacher, per-lesson override, correction intensity, humour level, UK/US, speaking speed, correction timing
  - Persona definitions are data, versioned, with guardrails
  - Persona never alters correction content (enforced by contract)
- Tasks: T-050.1 Persona spec files; T-050.2 Settings UI; T-050.3 Persona resolver
- Tests: TC-053

**US-056 - Teacher evaluation harness and guardrails** | P0 | 3 SP | Sprint 6 | Deps: US-052

- Description: As a developer, I want a golden-set evaluation of personas, so that humour never degrades accuracy.
- Business value: Humour never degrades accuracy.
- Acceptance criteria:
  - Golden set of >= 40 learner sentences with expected corrections
  - Same correction set across four personas (script, run manually within quota)
  - Guardrail rules (no demeaning content) checked by test prompts
- Tasks: T-056.1 Golden set; T-056.2 Runner; T-056.3 Report template
- Tests: TC-053, TC-054, TC-080

**US-065 - Correction timing modes** | P1 | 3 SP | Sprint 6 | Deps: US-052

- Description: As a learner, I want corrections immediately, after sentence or after conversation, so that I choose how I am interrupted.
- Business value: I choose how I am interrupted.
- Acceptance criteria:
  - Three timing modes implemented in chat
  - Post-conversation mode produces a correction report
  - Setting honoured per lesson
- Tasks: T-065.1 Mode logic; T-065.2 Report view
- Tests: TC-061


#### Feature F-16 - AI conversation

**US-051 - AI conversation with streaming** | P0 | 5 SP | Sprint 6 | Deps: US-046, US-050

- Description: As a learner, I want to chat with my teacher about topics at my level, so that I practise real conversation.
- Business value: I practise real conversation.
- Acceptance criteria:
  - Streaming responses; prompts adapted to level and teacher
  - Level-appropriate vocabulary constraint in system prompt
  - Free mode offers scripted role-plays instead
- Tasks: T-051.1 Chat UI; T-051.2 Prompt builder; T-051.3 Streaming route; T-051.4 Scripted fallback
- Tests: TC-055


#### Feature F-18 - Personalised homework

**US-053 - Personalised homework** | P1 | 3 SP | Sprint 6 | Deps: US-052, US-027

- Description: As a learner, I want homework built from my mistakes and weak skills, so that practice targets my gaps.
- Business value: Practice targets my gaps.
- Acceptance criteria:
  - Free mode assembles homework from stored exercises
  - AI variant generation optional and cached
  - Homework has due date and completion tracking
- Tasks: T-053.1 Selector; T-053.2 Optional generator; T-053.3 UI
- Tests: TC-057


#### Feature F-19 - Voice

**US-054 - Voice: speech recognition and synthesis with fallbacks** | P0 | 5 SP | Sprint 6 | Deps: US-051

- Description: As a learner, I want to speak and hear English in the browser, so that I train speaking and listening.
- Business value: I train speaking and listening.
- Acceptance criteria:
  - Web Speech API used when available; typed input always available
  - speechSynthesis with rate control mapped to speaking-speed setting
  - Unsupported browsers show clear fallback and support matrix link
- Tasks: T-054.1 Capability detection; T-054.2 STT/TTS wrappers; T-054.3 UI controls; T-054.4 Support matrix doc
- Technical notes: Browser STT may send audio to the browser vendor's service; disclose in privacy notice.
- Tests: TC-058

**US-066 - Optional Groq Whisper speech-to-text** | P2 | 3 SP | Sprint 8 | Deps: US-047, US-054

- Description: As a learner, I want higher-quality transcription when I provide a Groq key, so that speech input is more reliable.
- Business value: Speech input is more reliable.
- Acceptance criteria:
  - Audio sent only on explicit action; never stored
  - Respects per-minute/day audio limits (20 RPM, 2,000 RPD, 7,200 audio-seconds/hour on free plan as of 2026-11-20)
  - Falls back to browser STT or typed input
- Tasks: T-066.1 Adapter; T-066.2 Limits guard; T-066.3 Tests
- Technical notes: Stretch: droppable without breaking MVP.
- Tests: TC-059, TC-078


#### Feature F-21 - Diary & conversation summaries

**US-057 - Transcripts, summaries and retention fields** | P0 | 3 SP | Sprint 6 | Deps: US-051

- Description: As a learner, I want conversation summaries with configurable transcript retention, so that I review sessions without keeping everything forever.
- Business value: I review sessions without keeping everything forever.
- Acceptance criteria:
  - Transcript and summary stored; raw audio never stored
  - Retention setting (e.g. 30/90/365 days/forever) recorded
  - Extractive summary in free mode
- Tasks: T-057.1 Summary generator; T-057.2 Retention fields; T-057.3 UI
- Tests: TC-059, TC-072


### Epic E08 - Vocabulary, mistakes & diary


#### Feature F-17 - Mistake notebook & corrections

**US-024 - Mistake capture from exercises** | P0 | 2 SP | Sprint 2 | Deps: US-023

- Description: As a learner, I want wrong answers saved automatically to my mistake notebook, so that I can review what I got wrong.
- Business value: I can review what I got wrong.
- Acceptance criteria:
  - Wrong attempt creates/updates a mistake entry with original, correct answer, stored explanation
  - Repeat mistakes increment a counter
  - No AI call involved
- Tasks: T-024.1 Mistake schema; T-024.2 Capture on attempt; T-024.3 Dedup by exercise+error type
- Tests: TC-023

**US-052 - Correction engine and mistake entries** | P0 | 5 SP | Sprint 6 | Deps: US-051, US-024

- Description: As a learner, I want corrections with explanations saved to my notebook, so that errors become learning.
- Business value: Errors become learning.
- Acceptance criteria:
  - Correction objects (original, corrected, error type, explanation, confidence) validated by Zod
  - Persona renders feedback but cannot change the correction object
  - Low-confidence corrections labelled 'verify'
- Tasks: T-052.1 Correction schema and prompt; T-052.2 Persona renderer; T-052.3 Persist to mistakes; T-052.4 Labels
- Tests: TC-056

**US-064 - Mistake notebook review mode** | P1 | 3 SP | Sprint 7 | Deps: US-024, US-025

- Description: As a learner, I want to re-test my past mistakes, so that errors stop repeating.
- Business value: Errors stop repeating.
- Acceptance criteria:
  - Mistakes can enter review schedule
  - Resolved status after N correct reviews
  - Filter by error type
- Tasks: T-064.1 Review integration; T-064.2 UI
- Tests: TC-067


#### Feature F-21 - Diary & conversation summaries

**US-058 - English diary** | P1 | 3 SP | Sprint 6 | Deps: US-052

- Description: As a learner, I want a diary with optional AI feedback, so that I build a writing habit.
- Business value: I build a writing habit.
- Acceptance criteria:
  - Entries saved per day with word count
  - Feedback via AI when available, else rubric checklist
  - Corrections feed mistake notebook
- Tasks: T-058.1 Diary UI; T-058.2 Feedback routing; T-058.3 Tests
- Tests: TC-060


#### Feature F-20 - Vocabulary notebook & SRS

**US-025 - Vocabulary items and FSRS scheduling core** | P0 | 3 SP | Sprint 7 | Deps: US-019

- Description: As a learner, I want words scheduled for review at optimal intervals, so that I remember vocabulary.
- Business value: I remember vocabulary.
- Acceptance criteria:
  - Review scheduling uses ts-fsrs with stored parameters
  - Scheduler outputs match library reference tests
  - All state recomputable from review events
- Tasks: T-025.1 Vocabulary schema; T-025.2 Scheduler wrapper; T-025.3 Reference tests
- Tests: TC-062

**US-059 - Vocabulary notebook** | P0 | 3 SP | Sprint 7 | Deps: US-025

- Description: As a learner, I want to add, edit and organise words from lessons, chat and manually, so that I own my vocabulary.
- Business value: I own my vocabulary.
- Acceptance criteria:
  - Add word with meaning, example, tags, source
  - Words from lessons/corrections can be one-tap added
  - Search and filter
- Tasks: T-059.1 Notebook UI; T-059.2 Add-from-source actions; T-059.3 Search
- Tests: TC-063

**US-060 - Spaced repetition review session** | P0 | 5 SP | Sprint 7 | Deps: US-025, US-023

- Description: As a learner, I want a daily review session that works offline, so that retention stays high.
- Business value: Retention stays high.
- Acceptance criteria:
  - Due queue built from schedule; grades Again/Hard/Good/Easy
  - Works offline and syncs via events
  - Daily new/review limits configurable
- Tasks: T-060.1 Queue builder; T-060.2 Review UI; T-060.3 Offline events
- Tests: TC-064


### Epic E09 - Analytics & reports


#### Feature F-22 - Analytics & monthly reports

**US-062 - Progress analytics** | P0 | 5 SP | Sprint 7 | Deps: US-026, US-039

- Description: As a learner, I want charts of skills, attendance, mistakes and study time, so that I see improvement.
- Business value: I see improvement.
- Acceptance criteria:
  - Skill trend, attendance rate, repeated-mistake trend, AI calls per learning hour
  - All numbers derivable from raw events (reconciliation test)
  - Accessible chart alternatives (tables)
- Tasks: T-062.1 Projections; T-062.2 Chart components; T-062.3 Reconciliation tests
- Tests: TC-065

**US-063 - Monthly report** | P1 | 5 SP | Sprint 7 | Deps: US-062, US-033

- Description: As a learner, I want a monthly report with results and next goals, so that I stay motivated.
- Business value: I stay motivated.
- Acceptance criteria:
  - Deterministic report with exam results, attendance, vocabulary and mistakes
  - Optional AI narrative (cached) with fallback template
  - Report stored and re-viewable
- Tasks: T-063.1 Report builder; T-063.2 Template; T-063.3 Storage
- Tests: TC-066


### Epic E10 - Offline, sync & data rights


#### Feature F-23 - Offline & sync

**US-067 - Sync hardening and conflict policy** | P0 | 5 SP | Sprint 8 | Deps: US-023

- Description: As a learner, I want safe offline use with duplicate-proof sync, so that I never lose or double-count work.
- Business value: I never lose or double-count work.
- Acceptance criteria:
  - Outbox with retry/backoff; batches idempotent by clientEventId
  - Settings conflicts resolved by version check; events append-only
  - Fault-injection tests: duplicate, reorder, partial failure, clock skew
- Tasks: T-067.1 Outbox; T-067.2 Server batch handler; T-067.3 Conflict rules; T-067.4 Fault tests
- Tests: TC-064, TC-068

**US-068 - Offline content caching strategy** | P0 | 5 SP | Sprint 8 | Deps: US-004, US-021

- Description: As a learner, I want next lessons and reviews available offline, so that I can study without network.
- Business value: I can study without network.
- Acceptance criteria:
  - Next N lessons/exercises prefetched and versioned
  - Cache invalidation on content version change
  - Storage quota handling and eviction messages
- Tasks: T-068.1 Prefetch policy; T-068.2 Cache versioning; T-068.3 Quota UX
- Tests: TC-069, TC-076


#### Feature F-24 - Data export, deletion & retention

**US-069 - Account data export** | P0 | 3 SP | Sprint 8 | Deps: US-013

- Description: As a learner, I want to download all my data, so that I keep control.
- Business value: I keep control.
- Acceptance criteria:
  - Export JSON (+ Markdown for notebooks/diary) covers every user-owned table
  - Keys excluded; export schema documented
  - Export of 1 year of data completes <= 60 s
- Tasks: T-069.1 Exporter; T-069.2 Schema doc; T-069.3 Test: coverage of all tables
- Tests: TC-070

**US-070 - Account deletion and retention job** | P0 | 5 SP | Sprint 8 | Deps: US-069

- Description: As a learner, I want to delete my account and have old transcripts purged, so that my data does not linger.
- Business value: My data does not linger.
- Acceptance criteria:
  - Deletion removes all user rows and push subscriptions; verified by automated table scan
  - Retention job purges transcripts beyond setting
  - Confirmation and grace flow documented
- Tasks: T-070.1 Cascade design; T-070.2 Deletion job; T-070.3 Retention job; T-070.4 Scan test
- Tests: TC-071, TC-072


### Epic E11 - Content production (parallel track)

Parallel track; owner writes or reviews content. Content is the largest schedule risk (R-10).

| ID | Feature | Title | Needed by | Pri | Effort | Notes |
|---|---|---|---|---|---|---|
| CT-001 | F-26 | A1 curriculum content (5 modules, 25 lessons, ~300 exercises) | S1-S2 (needs 10 lessons by end S2) | P0 | 25 content-days | Author-written or AI-drafted + human-reviewed; CEFR-tagged; UK/US variants marked. |
| CT-002 | F-26 | A2 curriculum content (5 modules, 25 lessons, ~300 exercises) | S3-S5 | P0 | 25 content-days | Same pipeline as CT-001. |
| CT-003 | F-26 | Vocabulary lists A1-A2 (~1,000 items with examples and Arabic/French optional glosses TBD) | S2-S6 | P0 | 8 content-days | Gloss language depends on open question Q1. |
| CT-004 | F-10 | Placement bank: grammar, vocabulary, reading, listening items A1-C2 (>= 20 per level per skill at A1-B2, >= 10 at C1-C2) | S2-S3 | P0 | 20 content-days | Provisional difficulty from CEFR tag; recalibrate from attempts later. |
| CT-005 | F-10 | Writing and speaking prompts and rubrics (6 levels) with model answers | S2-S3 | P0 | 6 content-days | Rubrics adapted from CEFR descriptors; cite sources. |
| CT-006 | F-10 | Exam banks: 8 weekly, 2 monthly, 1 milestone per CEFR level A1-A2 | S3-S5 | P0 | 12 content-days | Versioned; no item reuse in consecutive weeks. |
| CT-007 | F-15 | Persona packs: style guides, canned phrases, guardrails for four teachers | S4-S5 | P0 | 3 content-days | Educational accuracy rule is shared; persona is style only. |
| CT-008 | F-12 | Recovery-lesson templates and scripted role-plays (free-mode conversation) | S4-S6 | P1 | 5 content-days | Needed for free-mode degradation of F-16. |

### Epic E12 - Release & hardening


#### Feature F-01 - Platform foundation (repo, CI, DB, PWA shell, deploy)

**US-071 - Accessibility audit and fixes** | P1 | 3 SP | Sprint 8 | Deps: US-005

- Description: As a learner, I want an accessible interface, so that I can use it with assistive technology.
- Business value: I can use it with assistive technology.
- Acceptance criteria:
  - Axe checks zero critical on key screens
  - Manual keyboard + screen-reader pass on 8 core flows
  - Audio tasks provide text alternative
- Tasks: T-071.1 Automated audit; T-071.2 Manual pass; T-071.3 Fix blockers
- Tests: TC-073

**US-073 - Backup automation and restore drill** | P0 | 3 SP | Sprint 8 | Deps: US-003

- Description: As a owner, I want automated encrypted backups, so that I can recover from loss.
- Business value: I can recover from loss.
- Acceptance criteria:
  - Nightly encrypted logical backup stored outside the database host
  - Restore into scratch DB performed and timed
  - Retention of backups documented
- Tasks: T-073.1 Backup workflow; T-073.2 Encryption; T-073.3 Restore drill
- Technical notes: Neon Free instant restore covers only a 6-hour window; do not rely on it.
- Tests: TC-075

**US-074 - Release checklist, user guide and final audit** | P0 | 2 SP | Sprint 8 | Deps: US-073, US-072

- Description: As a owner, I want a documented, verified release, so that I can operate the product confidently.
- Business value: I can operate the product confidently.
- Acceptance criteria:
  - README and operations guide complete
  - 12-audit.md re-run with all checks passing
  - Version tag and rollback tested
- Tasks: T-074.1 Docs; T-074.2 Final audit run; T-074.3 Tag
- Tests: TC-079


#### Feature F-04 - Ownership & isolation

**US-072 - Security review and hardening** | P0 | 3 SP | Sprint 8 | Deps: US-014, US-047

- Description: As a owner, I want a pre-release security review, so that known risks are closed.
- Business value: Known risks are closed.
- Acceptance criteria:
  - Threat-model walkthrough completed
  - Dependency audit clean of high/critical or accepted in ADR
  - CSP, HSTS and security headers verified
- Tasks: T-072.1 Review checklist; T-072.2 Headers/CSP; T-072.3 Dependency audit
- Tests: TC-074


## INIT-2 - Post-MVP (not scheduled; each requires a concrete justification)

| ID | Item | Trigger / justification |
|---|---|---|
| PM-01 | Tauri 2 desktop client | Only if a PWA limitation blocks a needed capability (e.g. reliable background reminders on desktop, local on-device TTS/STT bundles) |
| PM-02 | Expo mobile client | Only if iOS Web Push/offline storage limits prove unworkable after 4 weeks of real use |
| PM-03 | On-device TTS (Piper/Kokoro WASM) | Evaluate if browser voices are poor (R-20) |
| PM-04 | Pronunciation scoring | Out of MVP scope per decision |
| PM-05 | B1-C2 curated curriculum | After A1-A2 shipped; depends on learner level |
| PM-06 | Achievements/badges | Removed from MVP data model (ADR-019) |
| PM-07 | Item calibration from accumulated attempts | When >= 30 attempts per item exist |
| PM-08 | Email verification/reset | If a free email provider is verified |
