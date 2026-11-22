# 05 - API Specification (v1)

## 1. Conventions
- Base path `/api/v1`; JSON over HTTPS; contracts are Zod schemas in `packages/contracts` (single source for client and server).
- **Auth:** Better Auth session cookie (httpOnly, Secure, SameSite=Lax). Mutating requests must pass an Origin check. Unauthenticated -> `401`. Foreign or missing resource -> `404` (never `403`, to avoid existence leaks). Insufficient state -> `409`/`422`.
- **Success envelope:** `{ "data": <payload>, "meta": { "requestId": "...", "nextCursor": "..."? } }`.
- **Errors:** RFC 9457 `application/problem+json`: `{ type, title, status, detail, code, requestId, errors?: [{path, message}] }`. Stable `code` values: `UNAUTHENTICATED`, `NOT_FOUND`, `VALIDATION_FAILED`, `CONFLICT_VERSION`, `RATE_LIMITED`, `AI_FREE_MODE`, `AI_CONSENT_REQUIRED`, `SYNC_REJECTED`, `STATE_INVALID`.
- **Pagination:** cursor-based (`?limit=` default 25, max 100, `cursor`).
- **Idempotency:** event-creating endpoints require `clientEventId` (UUIDv7); repeats return `duplicate` with the original result.
- **Optimistic concurrency:** mutable aggregates (profile, series, diary) carry `version`; `PATCH` requires `If-Match: <version>` or `version` in body -> `409 CONFLICT_VERSION`.
- **Rate limits:** returned as `429` with `Retry-After`; defaults: auth 10/min/IP+identifier, AI routes 30/min/user, general 120/min/user.
- **Time:** instants ISO-8601 UTC (`2026-11-20T18:00:00Z`); local wall-time fields carry `tz`.
- **Versioning:** URL major version; additive changes only inside v1; deprecation noted in `Sunset` header.
- **Internal endpoints** (`/api/internal/*`) are HMAC-authenticated, not session-authenticated.

## 2. Endpoint inventory

Legend: **A** = authenticated, **O** = owner-scoped, **I** = idempotent via clientEventId, **S** = streaming (SSE), **AI** = may use AI gateway (free-mode fallback defined).

### 2.1 Auth and account (handled by Better Auth under `/api/auth/*`, plus app routes)
| Method | Path | Auth | Summary | Request -> Response |
|---|---|---|---|---|
| POST | /api/auth/sign-up/email | public* | Register (*only if `REGISTRATION_ENABLED`) | `{email,password,name}` -> user + session |
| POST | /api/auth/sign-in/email | public | Sign in | `{email,password}` -> session |
| POST | /api/auth/sign-out | A | Sign out | - -> 204 |
| POST | /api/v1/account/recovery-codes | A | Generate 10 codes (shown once) | - -> `{codes:[...]}` |
| POST | /api/v1/account/recovery | public | Reset password with a code | `{email,code,newPassword}` -> 204 |
| GET | /api/v1/me | A | Current user + profile + learning profile | -> `{user,profile,learning}` |

### 2.2 Profile and settings
| Method | Path | Summary | Body / response |
|---|---|---|---|
| GET | /api/v1/profile | Get profile | -> Profile |
| PATCH | /api/v1/profile | Update settings (timezone, variant, goals, availability, teacher, correction, humour, speed, timing, attendance defaults, retention) | partial Profile + version -> Profile |
| GET/PUT | /api/v1/onboarding | Read/save onboarding state | state -> state |
| POST | /api/v1/onboarding/complete | Mark complete | - -> 204 |

### 2.3 Curriculum and learning
| Method | Path | Summary |
|---|---|---|
| GET | /api/v1/curriculum | Levels, modules with progress |
| GET | /api/v1/modules/{id} | Module with lessons |
| GET | /api/v1/lessons/{id} | Lesson blocks + exercises (content_version in response; cacheable by version) |
| PUT | /api/v1/lessons/{id}/progress | Save progress (blocks_done, status) **I** |
| GET | /api/v1/learning/next | Engine recommendation `{activity, reasonCodes[], alternatives[]}` |
| GET | /api/v1/learning/today | Today dashboard aggregate |
| GET | /api/v1/skills | Skill mastery + estimates |

### 2.4 Events and sync
| Method | Path | Summary |
|---|---|---|
| POST | /api/v1/sync/events | Batch of events (`attempt`, `review`, `attendance`, `lesson_progress`, `assessment_response`, ...); returns per-event `applied|duplicate|rejected` **I** |
| GET | /api/v1/sync/status | Server cursor, content version, counts |
| GET | /api/v1/content/manifest | Content version hash + prefetch list for offline |

(Single-event convenience routes `POST /api/v1/attempts` and `POST /api/v1/reviews` call the same handler.)

### 2.5 Assessment
| Method | Path | Summary |
|---|---|---|
| POST | /api/v1/placement | Start or resume placement -> attempt + first item |
| GET | /api/v1/placement/current | Current state/section |
| POST | /api/v1/placement/{attemptId}/responses | Submit response, returns next item or section end **I** |
| POST | /api/v1/placement/{attemptId}/finish | Compute estimates -> result (no promotion) |
| GET | /api/v1/exams | List due/upcoming/past exams |
| POST | /api/v1/exams | Start exam of kind (`weekly|monthly|milestone`) |
| POST | /api/v1/exams/{attemptId}/responses | Submit response(s) **I** |
| POST | /api/v1/exams/{attemptId}/submit | Seal and score (objective); rubric items pending self-assessment |
| POST | /api/v1/exams/{attemptId}/self-assessment | Submit rubric self-scores (free mode) |
| GET | /api/v1/exams/{attemptId} | Result with evidence |
| GET | /api/v1/level | Official level, confidence, evidence log, pending promotion |
| POST | /api/v1/level/evaluate | Run promotion evaluation (idempotent; returns decision) |

### 2.6 Calendar and attendance
| Method | Path | Summary |
|---|---|---|
| GET | /api/v1/series | List class series |
| POST | /api/v1/series | Create series (weekdays, local time, duration, tz, teacher, plan) |
| PATCH | /api/v1/series/{id} | Update/pause (version) - regenerates future sessions |
| DELETE | /api/v1/series/{id} | End series (future sessions cancelled) |
| GET | /api/v1/sessions?from=&to= | Sessions in range (UTC) with state |
| POST | /api/v1/sessions | Create one-off session |
| GET | /api/v1/sessions/{id} | Session + attendance events |
| POST | /api/v1/sessions/{id}/check-in | Record `checked_in` **I** (rejects before window) |
| POST | /api/v1/sessions/{id}/activities/{activityId}/complete | Record `activity_completed` **I** |
| POST | /api/v1/sessions/{id}/complete | Record `session_completed` **I** |
| POST | /api/v1/sessions/{id}/excuse | `marked_excused` `{reason}` |
| POST | /api/v1/sessions/{id}/reschedule | `{newStartsAt}` -> new linked session |
| POST | /api/v1/sessions/{id}/cancel | Cancel before start |
| GET | /api/v1/attendance/summary?from=&to= | Rates by state |
| GET | /api/v1/recovery | Pending recovery lessons |
| GET | /api/v1/calendar/feed-token | Show feed URL (token) |
| POST | /api/v1/calendar/feed-token/rotate | Revoke + issue new |
| GET | /calendar/{token}.ics | Public ICS feed (token auth; read-only) |

### 2.7 Notifications
| Method | Path | Summary |
|---|---|---|
| GET | /api/v1/push/vapid-key | Public VAPID key |
| POST | /api/v1/push/subscriptions | Register device `{endpoint,keys,userAgent}` |
| DELETE | /api/v1/push/subscriptions/{id} | Revoke |
| GET | /api/v1/notifications | In-app reminders and status |
| PATCH | /api/v1/notifications/settings | Lead time, channels |

### 2.8 AI gateway and conversation
| Method | Path | Summary |
|---|---|---|
| GET | /api/v1/ai/providers | List configured providers (no secrets, `last4`, state, usage) |
| POST | /api/v1/ai/providers | Add `{providerKey,baseUrl,model,apiKey,softLimit,resetRule}` |
| PATCH | /api/v1/ai/providers/{id} | Update/reorder/enable; `apiKey` optional write-only |
| DELETE | /api/v1/ai/providers/{id} | Remove and delete ciphertext |
| POST | /api/v1/ai/providers/{id}/test | Minimal test call (counts toward usage) |
| GET | /api/v1/ai/usage?window= | Usage and next resets |
| PUT | /api/v1/ai/consent/{providerKey} | Record/revoke consent `{noticeVersion, accepted}` |
| GET | /api/v1/ai/status | `{mode: "ai"|"free", reason}` |
| POST | /api/v1/conversations | Start `{teacherId, topic?}` |
| GET | /api/v1/conversations | List (cursor) |
| GET | /api/v1/conversations/{id} | Transcript + corrections + summary |
| POST | /api/v1/conversations/{id}/messages | Send message -> **S** stream of assistant tokens + final structured corrections; **AI**; returns `AI_FREE_MODE` problem when exhausted (client switches to scripted mode) |
| POST | /api/v1/conversations/{id}/end | End and summarise (**AI** or extractive) |
| GET | /api/v1/scripted-dialogues | Free-mode role-plays (stored) |
| POST | /api/v1/writing/corrections | Correct text (diary/writing) **AI** |
| POST | /api/v1/transcribe | Optional Groq Whisper (multipart; not stored) **AI** |

### 2.9 Notebooks
| Method | Path | Summary |
|---|---|---|
| GET/POST | /api/v1/vocabulary | List/create |
| PATCH/DELETE | /api/v1/vocabulary/{id} | Edit/archive |
| GET | /api/v1/reviews/queue?limit= | Due items |
| POST | /api/v1/reviews | Submit rating **I** |
| GET | /api/v1/mistakes | List by status/type |
| PATCH | /api/v1/mistakes/{id} | Resolve/reopen/enrol in review |
| GET/POST | /api/v1/diary | List / create-or-update today |
| GET/PATCH | /api/v1/diary/{id} | Read/edit |
| POST | /api/v1/diary/{id}/feedback | Request feedback (**AI** or rubric) |
| GET | /api/v1/homework | List |
| POST | /api/v1/homework/generate | Build from mistakes (rules; optional AI variants) |
| PATCH | /api/v1/homework/{id} | Update status |

### 2.10 Analytics and reports
| Method | Path | Summary |
|---|---|---|
| GET | /api/v1/analytics/overview?from=&to= | Skills, attendance, mistakes, vocab, AI usage per learning hour |
| GET | /api/v1/reports | List monthly reports |
| GET | /api/v1/reports/{month} | Get or generate (deterministic) |
| POST | /api/v1/reports/{month}/narrative | Optional AI narrative (cached) |

### 2.11 Data rights and platform
| Method | Path | Summary |
|---|---|---|
| POST | /api/v1/account/export | Stream JSON export (+ Markdown bundle option) |
| POST | /api/v1/account/delete | Begin deletion `{confirmation}` (grace period decision D-09) |
| POST | /api/v1/account/delete/cancel | Cancel within grace period |
| GET | /api/v1/privacy/notices | Provider notices + versions |
| GET | /api/v1/health | App + DB health (no auth, minimal info) |
| POST | /api/internal/tick | HMAC-signed scheduler tick -> `{nextDueAt}` |

Endpoint count: **93 table rows** (a few rows cover two methods). Every user-owned route must appear in the isolation manifest (US-014).

## 3. Representative shapes

**Attempt event** (`POST /sync/events`):
```json
{ "events": [
  { "clientEventId": "0192...", "type": "exercise_attempt", "schemaVersion": 1,
    "occurredAt": "2026-11-20T18:03:10Z",
    "payload": { "exerciseId": "ex_...", "contentVersion": 3, "response": {"answer": "went"}, "timeMs": 4200, "sessionId": "ses_..." } } ] }
```
Response: `{ "data": { "results": [ { "clientEventId": "0192...", "status": "applied", "serverCorrect": true } ] } }`. Grading is **recomputed server-side** from the stored exercise (client grade is advisory) to keep the authoritative record deterministic.

**Engine recommendation:** `{ "activity": { "type": "lesson", "id": "les_..." }, "reasonCodes": ["REPEATED_MISTAKE:past_simple_irregular", "LOW_MASTERY:grammar"], "estimatedMinutes": 18, "alternatives": [...] }`.

**Correction (AI):** `{ "items": [ { "original": "I goed", "corrected": "I went", "errorType": "irregular_past", "explanation": "...", "confidence": 0.93 } ], "teacherMessage": "..." , "provider": "groq", "mode": "ai" }`.

**Problem example:**
```json
{ "type": "https://app/errors/ai-free-mode", "title": "AI unavailable", "status": 503,
  "code": "AI_FREE_MODE", "detail": "All providers exhausted or disabled.", "requestId": "..." }
```

## 4. Validation, authorisation and security rules
1. Every route declares a Zod request schema and response schema; unvalidated input never reaches services.
2. `withAuth` resolves `userId`; repositories require it; routes listed in the isolation manifest are attacked by US-014.
3. Free-form text length limits: messages <= 4,000 chars, diary <= 10,000, vocabulary fields <= 500.
4. Provider `baseUrl` must be https and not a private/loopback address (SSRF guard); redirects disabled.
5. Uploads (`/transcribe`): audio only, <= 25 MB, processed in memory, never persisted.
6. Logs never contain request bodies for AI, auth or provider routes.
7. CORS: same-origin only.
