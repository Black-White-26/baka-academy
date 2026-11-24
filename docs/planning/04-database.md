# 04 - Database

## 1. Technology choice (ADR-002)

**PostgreSQL on Neon Free** with Drizzle ORM and versioned SQL migrations (drizzle-kit).

| Option | For | Against | Verdict |
|---|---|---|---|
| Neon Postgres (Free: 0.5 GB, 100 CU-hours/project/month, scale-to-zero 5 min) | Real relational model, constraints, partial indexes, jsonb, multi-user-ready, easy backup (`pg_dump`) | Compute-hour budget; compute suspends at limit; 6-hour restore window | **Chosen**, with KV-gated tick and nightly backups |
| Cloudflare D1 (Free: 5M reads/day, 100K writes/day, 5 GB) | No compute metering; same platform as scheduler | SQLite dialect (no partial `ON CONFLICT` quirks aside, weaker types), tighter coupling to Cloudflare runtime, daily write cap | Documented fallback |
| Turso/libSQL | SQLite semantics, edge | Free numbers unverified here | Re-check before considering |
| Local SQLite file | Zero infra | Not viable on serverless hosts; no multi-device | Rejected |

Drizzle's dialect is chosen per project; a switch to SQLite means regenerating migrations and re-testing - cost is acknowledged and bounded by keeping domain logic outside SQL.

## 2. Conventions
> Sprint 1 note: user and `user_id` columns are `text` (Better Auth's native id format), not `uuid`; see docs/sprint-1/README.md.
- Primary keys: **UUIDv7** (time-ordered; generated app-side so clients can create event IDs offline); `text` for enums via CHECK or Postgres enums (decision: PG enums for stable sets, CHECK for evolving ones).
- Timestamps: `timestamptz` in UTC; every user-facing instant stores the IANA zone separately where needed (`tz text`).
- Every **user-owned** table has `user_id uuid NOT NULL REFERENCES "user"(id) ON DELETE CASCADE` and an index starting with `user_id`.
- **Shared content** tables (curriculum, module, lesson, exercise, question, question_version, rubric, exam_template, teacher_persona, content_release) have no `user_id`, are read-only for application users and written only by the seed process.
- Soft delete is not used except `archived` flags on user vocabulary; deletion is real (privacy).
- Money, billing: none.

## 3. Entity mapping from the brief

| Brief entity | Table(s) | Note |
|---|---|---|
| User | `user` (Better Auth) + `profile` | |
| Profile / LearningProfile | `profile`, `learning_profile` | settings vs official level state |
| SkillAssessment | `skill_estimate` | append-only history |
| Curriculum, Module, Lesson, Exercise | `curriculum`, `module`, `lesson`, `exercise` | shared, versioned |
| ExerciseAttempt | `exercise_attempt` | event-like, idempotent |
| Exam / ExamAttempt | `exam_template`, `assessment_attempt`, `assessment_response` | one attempt model for placement + exams (trimmed) |
| Question (versioned) | `question`, `question_version`, `rubric` | immutable versions |
| TeacherPersona | `teacher_persona` | versioned static data |
| Conversation, Message, Correction | `conversation`, `message`, `correction`, `conversation_summary` | |
| VocabularyItem, ReviewSchedule | `vocabulary_item`, `review_schedule`, `review_event` | |
| ClassSchedule, ClassSession, AttendanceEvent | `class_series`, `class_session`, `attendance_event` | |
| Homework, Notification | `homework`, `notification`, `push_subscription`, `ics_token` | |
| AIProviderConfig, AIUsage | `ai_provider_config`, `ai_provider_state`, `ai_usage`, `ai_consent`, `ai_cache` | |
| **Achievement** | **removed from MVP** | no leaderboards/gamification in scope; PM-06 |
| Added | `mistake_entry`, `diary_entry`, `monthly_report`, `skill_mastery`, `promotion_decision`, `sync_receipt`, `recovery_code`, `rate_limit`, `audit_log`, `error_log`, `content_release` | required by features/security |

Totals: **46 application tables + 4 Better Auth tables** (user, session, account, verification).

## 4. ERD (relationships; key columns shown)

```mermaid
erDiagram
  USER ||--|| PROFILE : has
  USER ||--|| LEARNING_PROFILE : has
  USER ||--o{ SKILL_ESTIMATE : history
  USER ||--o{ SKILL_MASTERY : projection
  CURRICULUM ||--o{ MODULE : contains
  MODULE ||--o{ LESSON : contains
  LESSON ||--o{ EXERCISE : contains
  USER ||--o{ LESSON_PROGRESS : tracks
  LESSON ||--o{ LESSON_PROGRESS : progress
  USER ||--o{ EXERCISE_ATTEMPT : makes
  EXERCISE ||--o{ EXERCISE_ATTEMPT : attempted
  CLASS_SESSION ||--o{ EXERCISE_ATTEMPT : during
  QUESTION ||--o{ QUESTION_VERSION : versions
  RUBRIC ||--o{ QUESTION_VERSION : scores
  EXAM_TEMPLATE ||--o{ ASSESSMENT_ATTEMPT : instantiates
  USER ||--o{ ASSESSMENT_ATTEMPT : takes
  ASSESSMENT_ATTEMPT ||--o{ ASSESSMENT_RESPONSE : has
  QUESTION_VERSION ||--o{ ASSESSMENT_RESPONSE : answered
  ASSESSMENT_ATTEMPT ||--o{ SKILL_ESTIMATE : produces
  USER ||--o{ PROMOTION_DECISION : decided
  TEACHER_PERSONA ||--o{ CONVERSATION : leads
  USER ||--o{ CONVERSATION : has
  CONVERSATION ||--o{ MESSAGE : contains
  CONVERSATION ||--o| CONVERSATION_SUMMARY : summarised
  MESSAGE ||--o{ CORRECTION : yields
  USER ||--o{ MISTAKE_ENTRY : keeps
  CORRECTION ||--o| MISTAKE_ENTRY : feeds
  EXERCISE ||--o{ MISTAKE_ENTRY : source
  USER ||--o{ DIARY_ENTRY : writes
  USER ||--o{ VOCABULARY_ITEM : owns
  VOCABULARY_ITEM ||--|| REVIEW_SCHEDULE : scheduled
  VOCABULARY_ITEM ||--o{ REVIEW_EVENT : reviewed
  MISTAKE_ENTRY ||--o| REVIEW_SCHEDULE : optionally
  USER ||--o{ CLASS_SERIES : plans
  CLASS_SERIES ||--o{ CLASS_SESSION : materialises
  CLASS_SESSION ||--o{ ATTENDANCE_EVENT : records
  CLASS_SESSION ||--o| CLASS_SESSION : recovery_for
  CLASS_SESSION ||--o{ NOTIFICATION : reminds
  USER ||--o{ PUSH_SUBSCRIPTION : devices
  USER ||--o{ ICS_TOKEN : feeds
  USER ||--o{ HOMEWORK : assigned
  USER ||--o{ AI_PROVIDER_CONFIG : configures
  AI_PROVIDER_CONFIG ||--|| AI_PROVIDER_STATE : state
  AI_PROVIDER_CONFIG ||--o{ AI_USAGE : meters
  USER ||--o{ AI_CONSENT : grants
  USER ||--o{ AI_CACHE : caches
  USER ||--o{ SYNC_RECEIPT : idempotency
  USER ||--o{ MONTHLY_REPORT : receives
  USER ||--o{ RECOVERY_CODE : holds
```

## 5. Schema

Types: `uuid`, `text`, `int`, `real`, `bool`, `timestamptz`, `date`, `time`, `jsonb`, `smallint[]`. `PK`, `FK`, `UQ`, `NN`. Every user-owned table below also has `user_id NN FK->user ON DELETE CASCADE` unless stated shared. `created_at timestamptz NN default now()` and `updated_at` are implied where marked `*ts`.

### 5.1 Profile and learning state
| Table | Columns | Keys / indexes / integrity |
|---|---|---|
| profile *ts | user_id PK FK, display_name text, timezone text NN (IANA, validated app-side), english_variant text CHECK in (en-GB,en-US), ui_language text default 'en', goals jsonb, weekly_availability jsonb, default_teacher text default 'baka', correction_intensity smallint 0-3, humour_level smallint 0-3, speaking_speed real 0.5-1.5, correction_timing text CHECK in (immediate,after_sentence,after_conversation), reminder_lead_min int 0-120 default 15, grace_min int 0-30 default 10, min_completion_pct int 50-100 default 70, check_in_required bool default true, transcript_retention_days int NULL (NULL = forever), onboarding_state jsonb, version int NN default 1 | optimistic concurrency via `version` |
| learning_profile *ts | user_id PK FK, official_level text CHECK A1..C2, level_confidence real 0-1, level_changed_at, placement_done bool, engine_snapshot jsonb | |
| skill_estimate | id PK, skill text CHECK 6 skills, band text A1..C2, score real, confidence real 0-1, verified bool (false = self-assessed), attempt_id FK NULL, created_at | idx (user_id, skill, created_at desc); append-only |
| skill_mastery | PK (user_id, skill), mastery real 0-1, n_events int, updated_at | projection; rebuildable |
| promotion_decision | id PK, from_level, to_level, decision text CHECK (promote,hold,review), evidence jsonb NN, decided_at | idx (user_id, decided_at) |

### 5.2 Shared content (no user_id)
| Table | Columns | Notes |
|---|---|---|
| content_release | version text PK, content_hash text NN, applied_at | records seeds |
| curriculum | id PK, code UQ, level, title, version int, status | |
| module | id PK, curriculum_id FK, position int, level, title, objectives jsonb | UQ(curriculum_id, position) |
| lesson | id PK, module_id FK, position int, title, est_minutes int, skills text[], blocks jsonb NN, content_version int, status, source text (curated/ai), review_status | UQ(module_id, position) |
| exercise | id PK, lesson_id FK NULL, type text CHECK 7 types, skill, level, payload jsonb NN, explanation text NN, content_version int, source, review_status | idx (lesson_id), (skill, level) |
| question | id PK, skill, level_tag, type, status | stable identity |
| question_version | id PK, question_id FK, version int NN, payload jsonb NN, difficulty_provisional real, difficulty_calibrated real NULL, rubric_id FK NULL, created_at, retired_at NULL | UQ(question_id, version); **immutable once referenced** (trigger rejects UPDATE of payload) |
| rubric | id PK, skill, version int, criteria jsonb NN | UQ(skill, version) |
| exam_template | id PK, kind text CHECK (weekly,monthly,milestone), level, composition jsonb, version int | |
| teacher_persona | id text PK (baka,milo,arthur,viktor), version int, spec jsonb NN | |

### 5.3 Learning activity
| Table | Columns | Keys / indexes |
|---|---|---|
| lesson_progress | PK (user_id, lesson_id), status text, blocks_done int, content_version int, completed_at | |
| exercise_attempt | id PK, exercise_id FK, content_version int, session_id FK NULL, correct bool, score real, response jsonb, time_ms int, client_event_id uuid NN, occurred_at, received_at | **UQ(user_id, client_event_id)**; idx (user_id, occurred_at desc), (user_id, exercise_id) |
| assessment_attempt | id PK, kind text CHECK (placement,weekly,monthly,milestone), template_id FK NULL, status text, started_at, submitted_at, state jsonb, result jsonb, content_release text | idx (user_id, kind, started_at desc) |
| assessment_response | id PK, attempt_id FK, question_version_id FK, response jsonb, score real, self_assessed bool, client_event_id uuid NN, answered_at | UQ(user_id, client_event_id) |
| mistake_entry *ts | id PK, source text CHECK (exercise,chat,diary,exam), exercise_id FK NULL, correction_id FK NULL, error_type text NN, original text, correction text NN, explanation text NN, repeat_count int default 1, status text (open,resolved), first_seen_at, last_seen_at | idx (user_id, status, last_seen_at desc), (user_id, error_type) |
| homework | id PK, session_id FK NULL, title, source text (rules,ai), items jsonb, due_at, status, completed_at | idx (user_id, status, due_at) |

### 5.4 Vocabulary and review
| Table | Columns | Keys / indexes |
|---|---|---|
| vocabulary_item *ts | id PK, lemma text NN, pos text, meaning text NN, example text, gloss jsonb, tags text[], source text, level text, archived bool | UQ(user_id, lemma, pos) |
| review_schedule | item_id PK FK (vocab or mistake via item_kind), item_kind text, fsrs_state jsonb NN, due_at timestamptz NN, last_review_at | idx (user_id, due_at) partial where not archived |
| review_event | id PK, item_id, item_kind, rating smallint 1-4, reviewed_at, prev_state jsonb, client_event_id uuid NN | UQ(user_id, client_event_id) |

### 5.5 Conversation and writing
| Table | Columns | Keys / indexes |
|---|---|---|
| conversation | id PK, teacher_id FK, topic, started_at, ended_at, provider_key text NULL, retention_until timestamptz NULL | idx (user_id, started_at desc), (retention_until) |
| message | id PK, conversation_id FK, role text CHECK (user,assistant,system_note), content text NN, created_at, meta jsonb | idx (conversation_id, created_at); content is transcript (no audio) |
| correction | id PK, source text, message_id FK NULL, diary_entry_id FK NULL, original, corrected, error_type, explanation, confidence real, persona_id, created_at | idx (user_id, created_at) |
| conversation_summary | conversation_id PK FK, summary text, key_points jsonb, vocabulary jsonb, source text (ai,extractive) | |
| diary_entry *ts | id PK, entry_date date NN, body text NN, word_count int, feedback jsonb, version int | UQ(user_id, entry_date) |
| monthly_report | id PK, month date NN, data jsonb NN, narrative text NULL, source text | UQ(user_id, month) |

### 5.6 Calendar and attendance
| Table | Columns | Keys / indexes / integrity |
|---|---|---|
| class_series *ts | id PK, title, teacher_id, weekdays smallint[] NN (1-7), local_start time NN, duration_min int CHECK 10-120, tz text NN, starts_on date NN, ends_on date NULL, status text (active,paused,ended), plan jsonb, version int | idx (user_id, status) |
| class_session *ts | id PK, series_id FK NULL, starts_at timestamptz NN, ends_at timestamptz NN, tz text NN, planned_activities jsonb, planned_minutes int, state text CHECK 9 states default 'scheduled', late bool default false, completion_pct real 0-100, rescheduled_to FK NULL, recovery_for FK NULL, closed_at, version int | CHECK ends_at > starts_at; **UQ(series_id, starts_at)** (idempotent materialisation); idx (user_id, starts_at), (state, ends_at) partial where state in (scheduled,in_progress) |
| attendance_event | id PK, session_id FK NN, type text CHECK (reminder_sent, lesson_opened, checked_in, activity_completed, session_completed, marked_excused, rescheduled, cancelled, auto_closed), occurred_at, received_at, payload jsonb, client_event_id uuid NULL | UQ(user_id, client_event_id) where not null; idx (session_id, occurred_at); **append-only** (no UPDATE/DELETE grants) |
| notification | id PK, session_id FK NULL, kind text, channel text (push,inapp), scheduled_for, sent_at, status | **UQ(session_id, kind, channel)** (reminder once) |
| push_subscription | id PK, endpoint text UQ NN, p256dh text, auth_secret_ct bytea, user_agent, created_at, last_success_at, revoked_at | pruned on 404/410 |
| ics_token | id PK, token_hash text UQ, created_at, revoked_at | |

### 5.7 AI
| Table | Columns | Keys / indexes |
|---|---|---|
| ai_provider_config *ts | id PK, provider_key text NN, base_url text NN (https), model text NN, position int NN, enabled bool, secret_ct bytea NN, secret_nonce bytea NN, key_version int NN, last4 text, soft_limit_rpd int, reset_rule text (pacific_midnight,utc_midnight,rolling_24h) | UQ(user_id, provider_key); UQ(user_id, position) |
| ai_provider_state | provider_id PK FK, state text (closed,open,half_open,auth_failed), cooldown_until, consecutive_failures int, last_error_class text | |
| ai_usage | PK (user_id, provider_id, model, window_start), requests int, input_tokens int, output_tokens int, audio_seconds int | |
| ai_consent | PK (user_id, provider_key), notice_version text NN, accepted_at, revoked_at | |
| ai_cache | key text PK (sha256), template_id text, template_version int, payload jsonb NN, created_at, last_used_at, hits int | idx (user_id, template_id); eviction by last_used_at |

### 5.8 Platform
| Table | Columns | Notes |
|---|---|---|
| sync_receipt | PK (user_id, client_event_id), type text, status text, received_at | central idempotency ledger for all event types |
| recovery_code | id PK, code_hash text NN, used_at | |
| rate_limit | key text PK, window_start, count int | DB-backed limiter |
| audit_log | id PK, user_id NULL FK ON DELETE CASCADE, action, entity, entity_id, meta jsonb, at | no secrets/content |
| error_log | id PK, at, request_id, user_id NULL, route, code, message text (redacted) | pruned after 30 days |

## 6. Indexing strategy
Index only what the API needs: `(user_id, ...)` prefixes for every list endpoint; partial indexes for due reviews and open sessions; unique indexes carry idempotency (attempts, reviews, sessions, notifications). Review `EXPLAIN` on the hottest queries (today dashboard, due reviews, calendar range, engine inputs) in US-026/US-037/US-060.

## 7. Integrity rules
1. Ownership: composite FK discipline - child rows must share parent `user_id` (enforced in repositories and tested by the isolation suite; DB-level composite FKs where cheap).
2. Immutability: `question_version` payload and `attendance_event`/`exercise_attempt` rows are append-only (revoke UPDATE/DELETE for the app role where practical; deletion only by user-deletion job).
3. State: `class_session.state` is a **projection**; a verification query recomputes it from `attendance_event` and the nightly health job flags mismatches.
4. Time: `ends_at > starts_at`; `tz` valid IANA (app-side); recurrence generates UTC instants.
5. Ranges: percentages 0-100, confidence 0-1, ratings 1-4.
6. Cascades: deleting `user` removes every user-owned row; shared content untouched.

## 8. Migrations (ADR-003)
- drizzle-kit generates SQL; **SQL files committed and reviewed**; applied by CI before production promote; one migration per PR concern.
- **Expand/contract**: add nullable column -> backfill -> switch code -> enforce NOT NULL in a later release; no destructive change in the same release as code that stops using it (rollback safety).
- CI creates an empty DB, applies all migrations, runs seeds, runs drift check, and tests a rollback-compatible deploy of the previous app build against the new schema.
- Seeds: content seeding is separate from schema migration, idempotent, recorded in `content_release`.

## 9. Data lifecycle
| Data | Created | Retention | Removal |
|---|---|---|---|
| Account/profile | onboarding | until deleted | account deletion (cascade) |
| Attempts, reviews, attendance events | learning | life of account (small) | deletion; export |
| Messages (transcripts) | chat | per `transcript_retention_days` (default 90) | retention job; deletion |
| Summaries | end of chat | until deleted | deletion |
| Raw audio | never stored | - | - |
| AI cache | gateway | LRU; 90 days unused | job; deletion |
| ai_usage | metering | 90 days | job |
| error_log | errors | 30 days | job |
| Backups | nightly | e.g. 30 days (decision D-09) | expiry; **deleted users persist in backups until expiry - disclosed in privacy notice** |
| Export | on demand | not stored server-side | n/a |

## 10. Capacity estimate
Per user-year: attempts ~36k rows (~11 MB), review events ~30k (~5 MB), messages ~20k (~18 MB), sessions ~200 (<1 MB), misc <5 MB => **~40 MB/year/user**; Neon Free 0.5 GB comfortably holds one user for years and a few users for months. Monitoring: storage and CU-hours dashboard checked in the sprint review.
