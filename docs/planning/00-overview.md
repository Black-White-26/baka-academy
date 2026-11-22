# 00 - Overview

Status: **DRAFT FOR APPROVAL** - planning phase only. No application code exists or will be written until explicit approval.
Verification date for all external facts: **2026-11-20**. Free-tier terms change often; each fact below names its source class (official doc, or third-party measurement) so it can be re-checked.

## 1. Vision

Baka English Academy is a personal, installable English academy that works for free: a structured CEFR curriculum, adaptive placement, exams, a class calendar with real attendance, spaced repetition and analytics - with an AI teacher (four personalities, one correction standard) as an *enhancement*, never a requirement.

## 2. Problem statement

Self-learners drop out because (a) there is no structure or accountability, (b) feedback is generic, (c) good AI tutoring is paid or quota-limited. The product replaces the missing structure (schedule, attendance, exams) with deterministic software that costs nothing to run, and spends scarce free AI quota only where it adds most value: conversation and writing/speaking feedback.

## 3. Scope at a glance

| In MVP | Post-MVP | Out of scope |
|---|---|---|
| PWA (Next.js), auth, onboarding, A1-A2 curriculum, exercises, learning engine, six-skill placement, exams, calendar, attendance, reminders (Push+ICS), AI gateway, four teachers, conversation, corrections, voice (browser), vocabulary+SRS, mistake notebook, diary, analytics, monthly report, offline sync, export/deletion | Tauri desktop, Expo mobile, on-device TTS (Piper/Kokoro), B1-C2 curriculum, item calibration, email flows, pronunciation scoring (explicitly out) | Public social, marketplace, group classes, human tutors, billing, leaderboards, advanced pronunciation scoring |

## 4. Information classification (Phase 1)

### 4.1 Confirmed requirements (from your brief; not re-asked)
Product concept and audience (one user, multi-user-ready model); zero running cost; zero-AI learning system; PWA-first Next.js strict TypeScript; Postgres or SQLite + Drizzle + Zod; Better Auth or simpler; CEFR A1-C2 with *estimated* results; four teachers and listed settings; six-skill adaptive placement; weekly/monthly/milestone exams with versioned banks and rubrics; learning engine inputs; recurring timezone-aware calendar (UTC + tz); attendance defaults (15 min reminder, 10 min grace, check-in required, 70% completion) and nine states; recovery lessons; vocabulary/mistake notebook/diary/summaries/analytics/reports; offline with idempotent event sync; export/deletion/minimal retention; provider-agnostic AI gateway with the seven listed requirements; free-first voice; out-of-scope list.

### 4.2 Proposed features (added by this plan; need your approval)
ICS calendar feed as reminder fallback (US-043); Cloudflare Worker scheduler (ADR-009); recovery codes instead of email reset (US-017); registration lockdown (US-018); persona = style layer over a neutral correction engine (ADR-014); rubric self-assessment for writing/speaking in free mode (US-034); explainable engine reason codes; FSRS for spaced repetition (ADR-012); nightly encrypted backup (US-073); content production track (E11).

### 4.3 Optional features
Groq Whisper STT (US-066); AI-generated homework variants; AI monthly-report narrative; Sentry error tracking (unverified free terms); on-device TTS later.

### 4.4 Open questions (Batch 1 - three questions only; defaults assumed so documentation is not blocked)

| # | Question | Why it matters | Default assumed |
|---|---|---|---|
| Q1 | What is your approximate current English level, and what is your first language? Do you want A1-A2 explanations to be bilingual (gloss in your first language)? | MVP curriculum covers A1-A2 only; a B1+ learner needs different content priorities (R-22). Bilingual glosses change the content schema (R-23). | Learner is A1-A2; UI and explanations English-only; schema supports optional glosses per language. |
| Q2 | How many hours per week can the developer(s) work, and how many people? | Sprint durations and the 9-sprint plan depend on it. | One developer, ~30 SP per 2-week sprint. |
| Q3 | Who writes/reviews A1-A2 content (you, AI-drafted with your review, or open-licensed sources)? | Content is the critical path (R-10). | AI-drafted offline, human-reviewed, committed as versioned files. |

### 4.5 Technical constraints
Only free plans and no card; no paid AI required; free-tier quotas are per-provider and volatile; Web Push on iOS requires a home-screen-installed PWA; browser Web Speech support is uneven; serverless functions are time-limited; the database may suspend when its free compute is exhausted.

### 4.6 Business constraints
Personal use (Vercel Hobby is for non-commercial use); no revenue; single owner; no support obligations; results are estimates, not certification.

### 4.7 Assumptions

| ID | Assumption | Impact if wrong |
|---|---|---|
| A-01 | The user supplies their own free provider keys (no shared server key). | Without keys, free mode only (still complete). |
| A-02 | Curriculum content for A1-A2 can be produced at ~100 content-days total (CT-001..CT-008). | Schedule slips; ship A1 first. |
| A-03 | One developer, ~30 SP per 2 weeks. | Re-baseline (Q2). |
| A-04 | UI language is English. | Add i18n layer (post-MVP). |
| A-05 | Learner uses a modern browser (Chrome/Edge/Safari current). | Voice and push degrade. |
| A-06 | Personal timezone may change (travel); sessions regenerate. | Covered by US-037. |
| A-07 | The repository is new; no existing code was found (no repository was provided). | n/a |

### 4.8 Contradictions and gaps found (challenges to your brief)

| ID | Finding | Resolution proposed |
|---|---|---|
| C-01 | The sprint outline holds ~282 SP of work; seven sprints cannot carry it without cutting scope or quality. | Nine sprints (S0-S8), 20 weeks; alternative cut list in decision D-01. |
| C-02 | The learning engine in Sprint 2 must use vocabulary retention and attendance, which are built in Sprints 4-7. | Engine v1 (S2: level, skills, mistakes), v1.1 (S4: attendance, time), v2 (S7: vocabulary). |
| C-03 | Placement spans A1-C2 but MVP content is A1-A2 only. | Placement pool covers all levels (smaller at C1-C2); learners placed above A2 get practice mode and exams, not curriculum (R-22, Q1). |
| C-04 | "Zero AI calls" conflicts with assessing writing and speaking. | Free mode uses rubric self-assessment with objective checks, flagged and confidence-capped (ADR-015). |
| C-05 | Vercel Hobby cron runs once per day with +/-59 min precision; a 15-minute reminder cannot rely on it. | Cloudflare Worker cron tick (ADR-009). |
| C-06 | A naive every-minute tick keeps Neon awake: 0.25 CU x ~730 h = ~182 CU-h > 100 CU-h free allowance (compute suspends at the limit). | KV-gated tick that opens the database only when something is due (US-009 measures it). |
| C-07 | Offline sync is listed for Sprint 6, but attempt storage appears in Sprint 2; retrofitting idempotency is costly. | Event-based attempts with client IDs from Sprint 2 (US-023); hardening in S8. |
| C-08 | "Achievement" entity vs "no leaderboards/gamification" scope. | Achievement removed from MVP (ADR-019). |
| C-09 | Better Auth email verification/reset needs an email service; no free option verified. | Disabled in MVP; recovery codes (US-017). |
| C-10 | Browser speech recognition may send audio to the browser vendor; conflicts with minimal-privacy messaging. | Disclose; typed input always available. |
| C-11 | "Keys never in browser storage" - the user must still type a key into a form once. | Transmit once over TLS, encrypt server-side, never persist client-side; show last 4 only. |
| C-12 | Browser TTS is not a true listening test (single synthetic voice, accent, OS variance). | Label as "synthetic listening"; transcript fallback; consider pre-recorded audio later (R-20). |
| C-13 | Default teacher is "angry, sarcastic" which may reduce adherence for some learners. | Kept as confirmed default; humour level, guardrails and one-tap switch to Milo (R-19). |
| C-14 | Neon free restore window is 6 hours - not a real backup. | Nightly encrypted dump + restore drill (US-073). |

## 5. Glossary

| Term | Meaning |
|---|---|
| CEFR | Common European Framework of Reference (A1-C2). Results here are estimates. |
| Free mode | Operation with zero AI calls; every MVP feature has a defined behaviour (see 12-audit.md). |
| AI gateway | Server module routing model calls through a provider interface with fallback, metering, caching. |
| Event | Immutable client/server record (attempt, review, check-in) with a client-generated ID for idempotency. |
| Session | One scheduled occurrence of a class. |
| Tick | Scheduled server invocation (every minute) that sends reminders and closes sessions. |
| SP | Story point. |
| FSRS | Free Spaced Repetition Scheduler algorithm used for vocabulary and mistake review. |
