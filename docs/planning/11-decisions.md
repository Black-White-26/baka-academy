# 11 - Architecture Decision Records and Decisions Requiring Your Approval

## Part A - Decisions that require your approval (prioritised)

| Pri | ID | Decision requested | My recommendation | Why it matters |
|---|---|---|---|---|
| 1 | D-01 | Sprint plan: 9 sprints / 20 weeks (S3, S4 at 3 weeks) vs the 7-sprint outline | Approve 9 sprints. Alternative: keep 7 by deferring vocabulary UI/SRS review, monthly report, mistake review mode, ICS feed and offline prefetch (~45 SP) | Realism of the whole schedule |
| 2 | D-02 | Answer Q1-Q3 (level and first language; capacity; who authors content) | Answer before Sprint 2 starts | Content is the critical path (R-10, R-22) |
| 3 | D-03 | Scheduler: Cloudflare Worker cron + KV-gated tick (ADR-009) | Approve, gated by the S0 spike (US-009) | Reminders cannot work on Vercel Hobby cron alone |
| 4 | D-04 | Database: Neon Free Postgres (ADR-002) with D1/Turso fallback | Approve; re-check Turso limits if the spike fails | Compute-hour limits suspend the DB |
| 5 | D-05 | Persona = style layer over neutral correction engine (ADR-014) | Approve | Accuracy over humour guarantee |
| 6 | D-06 | Free-mode writing/speaking scored by rubric self-assessment with reduced confidence (ADR-015) | Approve; accept that promotion evidence from these skills is weaker | Zero-AI constraint |
| 7 | D-07 | Authentication: Better Auth, email verification/reset disabled, recovery codes (ADR-004) | Approve | No free email service verified |
| 8 | D-08 | Placement covers A1-C2 but curriculum is A1-A2; higher levels get practice mode | Approve | Scope realism |
| 9 | D-09 | Retention defaults: transcripts 90 days, backups 30 days, deletion grace period 7 days with disclosure that backups expire later | Approve or change numbers | Privacy promise |
| 10 | D-10 | Remove Achievement entity; keep gamification out of MVP | Approve | Scope control |
| 11 | D-11 | Event-based attempts from Sprint 2 (offline-ready), hardening in S8 | Approve | Avoids costly retrofit |
| 12 | D-12 | Hosting on Vercel Hobby (non-commercial) for personal use | Approve; if you later share publicly or commercially, move to Cloudflare or self-host | Terms of use |
| 13 | D-13 | Package manager and toolchain versions (pnpm, TS 7.0.x, Next 16.x) subject to the S0 compatibility spike | Approve with spike authority to fall back one major | Toolchain risk R-17 |

## Part B - ADRs

Format: **Context -> Decision -> Consequences (+/-) -> Alternatives**. Status: Proposed (awaiting approval).

**ADR-001 Modular monolith in Next.js; no NestJS.** Context: one user, zero cost, simplicity. Decision: Next.js route handlers + `packages/domain`. (+) one deployable, shared types, offline reuse of rules. (-) long-running jobs limited to tick model; serverless time limits. Alternatives: NestJS (extra runtime, more ops), separate API (cost, latency). Revisit if jobs outgrow tick.

**ADR-002 Database: Neon Postgres Free.** Context: relational integrity, multi-user-ready. Decision: Neon Free + Drizzle. (+) constraints, jsonb, backups via pg_dump. (-) 0.5 GB, 100 CU-hours, suspend at limit, 6 h restore. Alternatives: D1 (verified free limits, no compute metering), Turso (unverified), SQLite file (not viable on serverless). Fallback path documented.

**ADR-003 Drizzle ORM + Zod contracts + versioned SQL migrations.** (+) typed SQL, committed migrations, shared validation. (-) Drizzle 0.x API may change: pin and test. Alternatives: Prisma (heavier engine), Kysely.

**ADR-004 Authentication: Better Auth.** Context: multi-user-ready, free, self-hosted. Decision: email+password, DB sessions, DB rate limits, recovery codes; no email flows in MVP. (-) account recovery without email is clunky; passkeys deferred. Alternatives: single shared passphrase (simpler but breaks multi-user-ready model and per-row ownership), Auth.js, hosted auth (free tiers unverified).

**ADR-005 AI gateway in-process, OpenAI-compatible protocol.** (+) provider swap = base URL + key; mock server testing. (-) Gemini/Cloudflare quirks need adapters. Alternatives: LiteLLM-style proxy (extra service), direct SDKs (lock-in).

**ADR-006 Bring-your-own provider keys, AES-256-GCM at rest, write-only API.** (+) no shared pooled keys, per-user quotas. (-) user must create free keys; server master key is a single secret to protect and rotate. Alternatives: shared server key (abuse risk), browser-held keys (rejected by brief).

**ADR-007 Deterministic, model-independent learning rules.** Placement, scoring, promotion, engine never call a model. (+) testable, free, explainable. (-) less adaptive than model-based tutoring.

**ADR-008 Event-based attempts with client IDs; idempotent sync via `sync_receipt`/unique constraints.** (+) offline-safe from day one. (-) slightly more complex than CRUD. Alternatives: CRDT (overkill), last-write-wins rows (loses data).

**ADR-009 Scheduler: Cloudflare Worker cron + KV gate calling a signed tick endpoint.** Context: Vercel Hobby cron once/day; naive tick burns Neon compute. (+) free, precise to the minute, database sleeps when idle. (-) second platform; KV state to refresh when schedule changes; spike required. Alternatives: GitHub Actions schedule (best-effort, >= 5 min), cron-job.org (third-party), Vercel Pro (paid).

**ADR-010 Attendance as projection of append-only events through a pure state machine.** (+) honest records, recomputable. (-) projection upkeep. Alternative: mutable status column set by UI (rejected: spoofable, no audit).

**ADR-011 Recurrence stored as local wall time + IANA tz, materialised to UTC 8 weeks ahead.** (+) DST-correct class times. (-) materialiser job; library choice (Temporal polyfill vs Luxon) settled in US-010. Rule: nonexistent local time shifts forward; ambiguous time uses the first occurrence.

**ADR-011 outcome (US-010, 2026-11-21):** the Temporal polyfill (`@js-temporal/polyfill`) is chosen; it passed 14/14 DST fixtures versus 12/14 for Luxon (wrong occurrence on fall-back overlaps).

**ADR-012 FSRS (ts-fsrs) for spaced repetition.** (+) modern, open algorithm, library with reference tests. (-) parameters default until enough review data. Alternative: SM-2 (simpler, less accurate).

**ADR-013 PWA first; Tauri/Expo only against a concrete PWA limitation.** (+) one codebase, free distribution. (-) iOS push needs home-screen install; storage can be evicted.

**ADR-014 Persona as a style layer over a persona-independent correction object.** (+) one correction standard, testable invariant. (-) slightly stiffer humour. Guardrails: no demeaning content; humour level; calm switch.

**ADR-015 Free-mode writing/speaking: rubric self-assessment + objective checks, flagged and weighted lower.** (+) satisfies zero-AI. (-) weaker evidence; confidence cap.

**ADR-016 Reminders via Web Push + ICS feed + in-app banner.** (+) layered reliability. (-) ICS delivers alarms but no deep-link check-in.

**ADR-017 Backups: nightly encrypted `pg_dump` via GitHub Actions + user export.** (+) free, independent of the DB host. (-) artifact retention limits to verify; restore drill needed.

**ADR-018 Sprint structure S0-S8 (justified deviation from S0-S6).** See D-01.

**ADR-019 Trim data model: remove Achievement; merge Exam/Placement attempts; add sync_receipt.** (+) smaller, consistent. (-) gamification deferred.

**ADR-020 Dependency policy.** Exact version pins; no release younger than 14 days; audit in CI; verified-versions table in 03.
