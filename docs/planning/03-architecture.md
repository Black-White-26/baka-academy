# 03 - Architecture

## 1. Style and justification

**Modular monolith**: one Next.js application (UI + route handlers) over a **pure-TypeScript domain package** that holds every business rule, plus one tiny **scheduler Worker** (Cloudflare) whose only job is to call the app once a minute when something is due.

Why not more:
- Single deployable on a free host; one user first; no network hops between services.
- **NestJS is not used.** It adds a second runtime, deployment and module system without solving a problem Next route handlers + a domain package do not already solve (ADR-001). Revisit only if background jobs outgrow the tick model.
- Business logic is *not* in route handlers or components: grading, engine, attendance, promotion, recurrence and SRS live in `packages/domain` and are imported by both client (offline grading) and server (authoritative recording). This satisfies "no duplicated business logic".

## 2. Verified external facts (checked 2026-11-20)

| Area | Fact | Source class | Design consequence |
|---|---|---|---|
| Gemini API free | Limits are per model, per project (not per key), viewable in AI Studio; daily quotas reset at midnight Pacific; preview models more restricted; a third-party measurement (25 Oct 2026) saw ~15 RPM on Flash-Lite variants, ~5 RPM on a Flash variant and a 20 requests/day cap on a newer Flash model | Official docs + third-party measurement | Never hard-code numbers; user sets caps per provider; meter handles Pacific reset; expect low daily counts |
| Gemini free-tier data | Unpaid-service content may be used to improve Google products | Third-party summary of terms (re-verify in terms) | Consent gate (US-055) |
| Groq free | Whisper (large-v3 and turbo): 20 RPM, 2,000 RPD, 7,200 audio-sec/hour, 28,800 audio-sec/day, 25 MB upload; LLM limits per model (e.g. gpt-oss-120b 30 RPM, 1,000 RPD, 200K tokens/day reported); some aggregator pages quote different figures (e.g. 14,400 RPD) | Official docs table + third parties (conflicting) | Treat the **lower** figure as truth; meter by audio seconds; verify in console |
| OpenRouter free | `:free` model IDs: 20 RPM and 50 requests/day (1,000/day after >= $10 of lifetime credit purchase); free model list rotates | Third-party compilations citing OpenRouter | Last-resort fallback only |
| Cloudflare Workers AI | 10,000 Neurons/day free; not OpenAI-protocol drop-in | Third-party compilations | Dedicated adapter; optional |
| Vercel Hobby | Free, non-commercial; cron once/day, timing within the hour, UTC; 1M function invocations/month, 100 GB transfer, 4 active-CPU hours | Official docs + third-party guide | Cannot drive 15-min reminders; scheduler Worker needed; personal use only |
| Neon Free | 0.5 GB storage and 100 CU-hours per project per month; compute scales to zero after 5 min idle; at any monthly limit compute is suspended until next month; instant restore window 6 hours | Official docs | KV-gated tick; nightly backup; monitor CU-hours |
| Cloudflare D1 free (alternative) | 5M rows read/day, 100K rows written/day, 5 GB total | Official docs | Documented fallback DB (ADR-002) |
| Turso free | Page fetched but free-plan numbers were truncated | - | **Unverified - do not rely**; re-check before choosing |
| Not verified here | GitHub Actions free minutes for private repos; Cloudflare KV free quotas and free-plan cron-trigger count; Sentry/Resend free terms; Gemini OpenAI-compatible base URL and model IDs | - | Verify in the stated sprint spikes (US-002, US-009, US-045) |

### Package versions (npm registry, 2026-11-20 - pin exact versions in US-001 after the S0 compatibility spike)
Next.js 16.4.6; React 19.3.1; TypeScript 7.0.2; Zod 4.6.7; Drizzle ORM 0.45.4 (pre-1.0) with drizzle-kit 0.31.11; Better Auth 1.7.27; @serwist/next 9.5.15; web-push 4.0.0; ts-fsrs 6.0.0; Dexie 4.4.7; @neondatabase/serverless 1.2.1; Tailwind CSS 4.3.5; Vitest 5.1.1; Playwright 1.65.1; openai SDK 7.62.0 (optional client for OpenAI-compatible endpoints; plain `fetch` is acceptable).
**Sprint 0 outcome (2026-11-21):** TypeScript is pinned to **6.0.3** because typescript-eslint supports only TypeScript < 6.1; Next resolves to 16.4.5 and Vitest 5.1.0 under the 14-day rule; Serwist was replaced by a minimal hand-written service worker; the Temporal polyfill (0.5.1) was chosen over Luxon (see docs/sprint-0 in the repository).
**Original compatibility risks (now settled above):** TypeScript 7 (native toolchain) with Next/ESLint/Drizzle; Serwist with Next 16's bundler; Drizzle 0.x API stability (pin and test migrations).

## 3. Component architecture

### 3.1 Frontend
Next.js App Router, React Server Components for read-mostly pages, client components for exercise runners and chat. Tailwind for styling. Client state: server state via route-handler fetch with a small cache layer; local state with React state/reducers; **offline state in IndexedDB (Dexie)**. Service worker (Serwist) precaches shell and versioned content. No global state library until a concrete need appears.

### 3.2 Backend
Route handlers on the Node runtime (not Edge: needs crypto, DB driver, web-push). Layers: `route -> withAuth/validate (Zod) -> service -> repository (owner-scoped) -> DB`. Services call `packages/domain` pure functions. The AI gateway is a server module `server/ai` (no network exposure of its own).

### 3.3 Packages
| Package | Contents | Imported by |
|---|---|---|
| `packages/domain` | grading, learning engine, mastery, attendance state machine, promotion, CEFR estimator, placement algorithm, recurrence, SRS wrapper | web client + server + tests |
| `packages/contracts` | Zod schemas for API, events, content | web client + server + worker |
| `packages/content` | curated content files + validator CLI + seeds | CI, server seeding |
| `apps/web` | Next.js app | - |
| `workers/tick` | Cloudflare Worker (cron, KV, HMAC) | deployed separately |

### 3.4 External services
Free-tier only: Vercel Hobby (hosting), Neon Free (Postgres), Cloudflare Workers (+KV) (scheduler), GitHub (repo, Actions CI and backup workflow), AI providers (user keys), browser APIs (Web Speech, Push, IndexedDB).

## 4. Scalability and performance (one user first)
Expected volume per user: ~100 attempt events/day (~11 MB/year), ~50 KB/day transcripts (~18 MB/year), ~1,500 sessions materialised per year. Total < 100 MB/user/year, so 0.5 GB lasts years for one user; **multi-user capacity on Neon Free is only a handful of users** - acceptable (personal use first). Budgets: LCP <= 2.5 s, exercise interaction <= 100 ms (grading client-side), non-AI API p95 <= 500 ms (indexed queries, no N+1), JS shipped for exercise route <= 200 KB gz (target; measured in US-004/US-068).

## 5. Learning-system design (model-independent)
- **Learning engine:** pure function `decide(profileSnapshot) -> {activity, reasonCodes[]}`. Inputs by version: v1 level, skill mastery, repeated mistakes; v1.1 + attendance + available minutes; v2 + vocabulary retention risk. Deterministic, explainable, fully unit-tested.
- **Mastery:** per skill, exponentially weighted accuracy with difficulty weighting; recomputable from events.
- **Placement:** staircase per skill with stop rules; estimator outputs level + confidence from item count, response consistency and verification status; **CEFR estimate and promotion rules never call a model** (BR-07/BR-08).
- **Exams:** assembled from versioned banks; each question has immutable versions; attempts store version IDs.
- **Content:** files validated by Zod, seeded idempotently; AI may *draft* content offline, a human reviews, content is frozen and versioned.

## 6. AI gateway

### 6.1 Responsibilities
Provider abstraction, fallback chain, backoff, circuit breaker, per-user keys, metering, soft limits, cache, pre-generation, consent gate, structured-output validation, free-mode signalling. Rules (placement, scoring, curriculum) never import it.

### 6.2 Provider interface (contract, not code)
`chat(request) -> stream|result` with fields: messages, model alias, temperature, max tokens, response schema (optional JSON schema), timeout; `transcribe(audio) -> text` (optional capability). Result includes provider id, model, usage tokens, latency, finish reason. Errors are typed: `RateLimited(retryAfter)`, `Unavailable`, `Timeout`, `AuthFailed`, `ContentRejected`, `Malformed`.
Adapters: **OpenAI-compatible generic** (base URL + key + model), configured presets for Gemini, Groq, OpenRouter; **Cloudflare adapter** (own REST); optional OpenAI/paid provider through the same generic adapter.

### 6.3 Fallback and circuit breaker
Per user ordered chain. For each attempt: check consent -> check soft limit -> check breaker (closed/open/half-open with `cooldown_until`, set from `retry-after` when provided) -> call with timeout -> classify error. 429/5xx/timeout => exponential backoff with jitter (e.g. 0.5 s, 1 s, 2 s; max 3 tries per provider before breaker opens) then next provider. `AuthFailed` disables the provider until the key is updated. When the chain is exhausted the gateway returns `FreeMode` (typed) and the caller uses the free path. Breaker state is persisted (`ai_provider_state`) because serverless instances do not share memory.

### 6.4 Keys
AES-256-GCM, random 96-bit nonce per secret, master key from server env (`KEY_ENCRYPTION_KEY_V<n>`), key version stored with ciphertext to support rotation. Plaintext exists only in memory during a call. API accepts keys write-only and returns `last4`. Logger redacts `authorization`, `x-api-key`, known key patterns; automated test greps logs, responses and the client bundle (TC-049). Keys are excluded from export and are deleted with the account.

### 6.5 Metering and limits
`ai_usage(user, provider, model, window_start, requests, input_tokens, output_tokens, audio_seconds)`. Window boundaries follow each provider's reset rule (e.g. Gemini: midnight Pacific; others UTC) configured per provider. Soft limit = user cap x 0.8 default; priority order when budget is low: conversation > correction > homework generation > pre-generation > report narrative.

### 6.6 Cache and pre-generation
Cache key = `sha256(template_id@version + normalised params + level + locale)`. Stored: generated lessons, explanations, homework variants, scripted dialogues. Pre-generation job uses leftover quota (never more than 30% of daily soft limit) to produce next-week materials; items enter as `source=ai`, `review_status=unreviewed` and are labelled in UI.

### 6.7 Teacher pipeline: one correction standard
1. **Correction call** returns a structured object `{items:[{original, corrected, errorType, explanation, confidence}], overallNotes}` validated by Zod; the prompt and schema are persona-independent.
2. **Persona rendering** wraps the validated items in teacher style (same call when budget is tight, with the correction object as a separate schema field that is never edited by the persona renderer).
3. Guardrails: persona rules forbid demeaning content (no attacks on identity, intelligence or background), cap sarcasm by humour level, and require the correction explanation to be literal. A "calm" switch forces neutral wording.
4. Evaluation harness (US-056) runs a golden set across four personas and fails when correction items differ.
5. User text is treated as untrusted data; system prompts instruct models to ignore instructions inside user content; outputs are schema-validated; no tool access.

### 6.8 Degradation (free mode)
Every AI-dependent feature has a defined free path (table in 12-audit.md). The UI shows an "AI on / Free mode" badge and never blocks learning.

## 7. Voice
| Capability | Default | Optional | Limits and fallback |
|---|---|---|---|
| Speech-to-text | Web Speech API `SpeechRecognition` | Groq Whisper via `/audio/transcriptions` (free: 20 RPM, 2,000 RPD, 7,200 audio-sec/h) | Support is uneven (best in Chromium-based browsers and Safari with prefixes; absent or partial elsewhere) - detect at runtime; typed input always available; some browsers send audio to a vendor service - disclose; no raw audio stored |
| Text-to-speech | `speechSynthesis` | On-device Piper/Kokoro (post-MVP evaluation) | Voice list and quality vary by OS; synthetic single-accent audio; text transcript fallback; rate maps to speaking-speed setting |
| Pronunciation scoring | Out of scope | - | - |
Support matrix is maintained in S-31 and re-verified in US-054.

## 8. Offline and synchronisation
- **Precache** shell + next N lessons and exercises (US-068); content versioned by hash; cache invalidated on content version change.
- **Outbox** in IndexedDB; every user action that changes server state is an *event*: `{clientEventId (UUIDv7), type, schemaVersion, occurredAt (device clock), payload}`.
- **Server** `POST /api/v1/sync/events` accepts batches; unique `(user_id, client_event_id)`; each event processed once; response returns per-event status (`applied|duplicate|rejected`) so the client can purge the outbox safely. Out-of-order events are safe because state is derived from append-only events; `occurredAt` is advisory, server `received_at` is authoritative for ordering ties. Clock skew > 24 h flagged.
- **Settings/profile** use optimistic concurrency (`version` column) - the only last-writer-wins-with-check data.
- **Not available offline:** AI chat, provider calls, exam *submission scoring of server-sealed exams* (answers queue and score on reconnect).

```mermaid
sequenceDiagram
  participant UI as Client UI
  participant OB as Outbox (IndexedDB)
  participant SW as Service worker
  participant API as /api/v1/sync/events
  participant DB as Database
  UI->>OB: append event (clientEventId)
  UI->>UI: grade locally (domain package)
  loop when online
    OB->>API: batch of events
    API->>DB: insert ... ON CONFLICT (user_id, client_event_id) DO NOTHING
    API-->>OB: per-event status applied/duplicate/rejected
    OB->>OB: remove acknowledged events
  end
  Note over SW,OB: Retry with exponential backoff; duplicates are harmless
```

## 9. Scheduler ("tick") design

Problem: reminders at T-15 min and session closing need a trigger more frequent than Vercel Hobby cron (once/day, +/-59 min) and must not keep Neon awake (a naive minute tick = ~182 CU-hours/month > 100 free).

Design (ADR-009):
1. Cloudflare Worker with cron trigger `* * * * *` and a KV key `next_due_at` (epoch seconds).
2. Each minute: if `now >= next_due_at - 60 s` -> `POST {APP}/api/internal/tick` with `X-Signature = HMAC-SHA256(secret, timestamp.body)` and `X-Timestamp`; else do nothing (database stays asleep).
3. App verifies signature + timestamp (+/-120 s) + replay cache, then: sends due reminders, closes sessions past their window, materialises sessions, runs retention jobs, and returns `nextDueAt` (the earliest of next reminder, next window close, next materialisation, 60 min safety).
4. When the user edits the schedule, the app calls the Worker's `/refresh` (HMAC-signed) to lower `next_due_at` immediately.
5. Safety net: forced tick at least hourly -> <= 24 DB wake-ups/day.
Budget estimate: each wake keeps compute up ~5 min at the assumed minimum 0.25 CU => 24 x 5 min x 0.25 CU = 0.5 CU-h/day ~ 15 CU-h/month for ticks, leaving the rest of the 100 CU-hours for study traffic (to be measured in US-009).
Fallbacks if the spike fails: GitHub Actions scheduled workflow (best-effort, minimum 5-minute interval) plus ICS calendar alarms; or move the DB to a non-compute-metered free store (D1/Turso after verification).

## 10. Attendance and class state machine

```mermaid
stateDiagram-v2
  [*] --> scheduled
  scheduled --> in_progress: checked_in (within grace)
  scheduled --> in_progress: checked_in (after grace, before end) [late flag]
  scheduled --> missed: auto_closed (no check-in by end)
  scheduled --> excused: marked_excused
  scheduled --> rescheduled: rescheduled (before start)
  scheduled --> cancelled: cancelled (before start)
  in_progress --> attended: session_completed (>=70% and on time)
  in_progress --> late: session_completed (>=70% and late flag)
  in_progress --> incomplete: auto_closed or session_completed (<70%)
  missed --> excused: marked_excused (within 48h)
  missed --> [*]: recovery_lesson_created
  attended --> [*]
  late --> [*]
  incomplete --> [*]
  excused --> [*]
  rescheduled --> [*]
  cancelled --> [*]
```
All transitions are produced by a pure function `reduce(session, event)`; the attendance state is a **projection of events**, recomputable at any time (and re-verified in tests). `lesson_opened` is logged for analytics but has no transition.

## 11. Security

### 11.1 Authentication
Better Auth (self-hosted, free) with email+password, DB-backed sessions, httpOnly Secure SameSite=Lax cookies, DB-stored rate limits, recovery codes. Email verification/reset disabled until a free email provider is verified. Optional social login post-MVP.

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as Next.js /api/auth
  participant D as Database
  B->>A: POST sign-in (email, password)
  A->>A: rate-limit check (DB)
  A->>D: load user, verify password hash
  A->>D: create session
  A-->>B: Set-Cookie session (httpOnly, Secure, SameSite=Lax)
  B->>A: API request with cookie
  A->>D: validate session -> userId
  A->>A: withAuth injects userId; repositories require userId
```

### 11.2 Authorisation
Every user-owned table has `user_id NOT NULL`. Repositories require `userId` and add it to every query; routes cannot import the DB client directly (lint rule); foreign rows return 404. Isolation suite (US-014) enumerates all routes from a manifest; a route absent from the manifest fails CI. Optional defence in depth: Postgres row-level security with a per-request `app.user_id` setting - **recommended post-MVP** because it complicates the serverless pooled driver.

### 11.3 Threats and mitigations
| Threat | Mitigation |
|---|---|
| Cross-user data access (IDOR) | Owner-scoped repositories, 404 on foreign rows, isolation suite |
| Provider key theft | AES-GCM at rest, write-only API, redaction, leak tests, no client storage |
| Prompt injection via user text | Untrusted-data prompts, schema validation, no tools, outputs never executed |
| Abuse of AI quota | Soft limits, per-user rate limits, registration lockdown |
| CSRF | SameSite cookies + Origin check on mutating routes |
| XSS | React escaping, CSP (nonce), sanitise any rich content, no `dangerouslySetInnerHTML` without sanitiser |
| Tick endpoint abuse | HMAC + timestamp + replay protection, IP irrelevant |
| Push endpoint leakage | Subscription endpoints stored per user, deleted on revoke/account deletion |
| ICS token leakage | Long random token, revocable, read-only feed with minimal fields |
| Dependency compromise | Pinned versions, audit in CI, delay adopting releases < 2 weeks old |
| Secrets in repo | Secret scanning in CI, `.env` ignored, Zod env validation |
| Data loss | Nightly encrypted backup + restore drill |
Input validation: Zod at every boundary (contracts shared). Rate limiting: auth + sensitive routes via DB-backed limiter (no paid Redis).

### 11.4 Backup and recovery
Nightly GitHub Actions workflow: `pg_dump` -> encrypt (age or GPG, key held by owner) -> store as workflow artifact with documented retention (verify) and optionally a second copy in the owner's storage; quarterly restore drill into a scratch DB (US-073). User-triggered JSON export is a secondary safeguard. Neon's 6-hour instant restore is treated as convenience only.

## 12. Infrastructure

| Concern | Choice (free) | Notes |
|---|---|---|
| Hosting | Vercel Hobby | Personal, non-commercial; fallback Cloudflare Pages/Workers |
| Database | Neon Free Postgres | Fallback D1/Turso (verify) via Drizzle dialect change; ADR-002 |
| Scheduler | Cloudflare Worker cron + KV | ADR-009 |
| CI/CD | GitHub Actions | Typecheck, lint, tests, build, migration check, preview deploy, prod deploy on main |
| Logging | Structured JSON to platform logs with request id; redaction | No third-party service required |
| Error tracking | In-app `error_log` table + platform logs (MVP); Sentry free optional (terms unverified) | Avoid dependency until verified |
| Environments | `development` (local + Docker/Neon branch), `production`; **no staging** (one user; Vercel preview deploys + Neon branch per PR cover its purpose) | Add staging only if multi-user opens |
| Secrets | Platform env vars; separate per environment | Never committed |
| Deployment | Migrations run in CI before production promote; app deploys atomically | Rollback = redeploy previous build; DB changes use expand/contract so rollback is safe |
| Rollback | One-command promote previous deployment; migration policy: backwards-compatible for one release | Drill in US-008 |

### Environment variables
`DATABASE_URL`, `APP_URL`, `BETTER_AUTH_SECRET`, `REGISTRATION_ENABLED`, `KEY_ENCRYPTION_KEY_V1` (32 random bytes, base64), `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `TICK_HMAC_SECRET`, `CF_WORKER_REFRESH_URL`, `ICS_TOKEN_PEPPER`, `LOG_LEVEL`. Worker: `APP_TICK_URL`, `TICK_HMAC_SECRET`, KV binding `GATE`.

## 13. Diagrams

### 13.1 System context
```mermaid
flowchart LR
  U[Learner] -->|PWA| APP[Baka English Academy]
  APP -->|chat/transcribe, user keys| AI[(AI providers: Gemini, Groq, OpenRouter, Cloudflare, optional paid)]
  APP -->|Web Push| PUSH[Browser push services]
  SCH[Cloudflare Worker cron] -->|signed tick| APP
  U -->|subscribe ICS| CAL[Calendar app]
  CAL -->|HTTP GET feed| APP
  APP --> DB[(Postgres)]
```

### 13.2 High-level architecture
```mermaid
flowchart TB
  subgraph Browser
    UI[Next.js UI] --> DOM1[domain package]
    UI --> SW[Service worker]
    UI --> IDB[(IndexedDB outbox + content cache)]
  end
  subgraph Vercel
    RH[Route handlers] --> SVC[Services] --> REPO[Owner-scoped repositories] --> DBC[(Neon Postgres)]
    SVC --> DOM2[domain package]
    SVC --> GW[AI gateway]
    SVC --> PUSHS[web-push sender]
  end
  UI <-->|REST /api/v1| RH
  IDB -->|sync events| RH
  GW --> P1[Provider A] & P2[Provider B] & P3[Provider C]
  CF[Cloudflare Worker + KV] -->|HMAC tick| RH
```

### 13.3 Components (server)
```mermaid
flowchart LR
  subgraph server
    AUTH[Auth] --- GUARD[withAuth + validate]
    GUARD --> CUR[Curriculum svc]
    GUARD --> ASM[Assessment svc]
    GUARD --> CAL[Calendar/Attendance svc]
    GUARD --> AIS[AI svc]
    GUARD --> VOC[Vocabulary svc]
    GUARD --> ANA[Analytics svc]
    GUARD --> DATA[Data rights svc]
    AIS --> GW[Gateway: chain, breaker, vault, meter, cache]
    CAL --> TICK[Tick handler]
  end
  CUR & ASM & CAL & VOC & ANA --> DOMAIN[(domain package)]
```

### 13.4 AI gateway fallback sequence
```mermaid
sequenceDiagram
  participant C as Caller (chat)
  participant G as Gateway
  participant P1 as Provider 1
  participant P2 as Provider 2
  C->>G: request (userId, task)
  G->>G: consent, soft limit, cache lookup
  alt cache hit
    G-->>C: cached result
  else miss
    G->>P1: call (timeout)
    P1-->>G: 429 retry-after 20s
    G->>G: open breaker P1 until +20s, backoff + jitter
    G->>P2: call
    P2-->>G: 200
    G->>G: record usage, validate schema, cache
    G-->>C: result (provider=P2)
  end
  Note over G,C: if all providers fail -> FreeMode result (typed)
```

### 13.5 Deployment
```mermaid
flowchart LR
  DEV[Developer push] --> GH[GitHub repo]
  GH --> CI[GitHub Actions: typecheck, lint, test, build, migration check]
  CI -->|PR| PREV[Vercel preview + Neon branch]
  CI -->|main| PROD[Vercel production]
  CI -->|migrate before promote| NEON[(Neon production)]
  GH -->|nightly| BK[Backup workflow: pg_dump + encrypt]
  BK --> NEON
  WRK[Cloudflare Worker + KV] -->|tick| PROD
```
(ERD: see 04-database.md.)

## 14. Post-MVP clients: justification gates
- **Tauri 2 desktop**: only if PWA cannot deliver required behaviour on desktop - e.g. reliable background reminders when the browser is closed, or bundled on-device TTS/STT models too large for browser storage.
- **Expo mobile**: only if after >= 4 weeks of real use iOS/Android Web Push or IndexedDB eviction proves unworkable (iOS requires home-screen install for push; storage can be evicted).
Both reuse `packages/domain` and `packages/contracts`, which is why those boundaries exist now.
