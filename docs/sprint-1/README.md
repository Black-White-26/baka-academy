# Sprint 1 - Identity and isolation: status report

Date: 2026-11-24. Scope: US-011..US-018 (31 SP). Verified in the build sandbox: `pnpm check` green (format, typecheck, lint, 71 tests, production build, client-bundle leak check). Migration 0001 applied to the Neon project `baka-academy` (9 public tables).

| Story | Status | Evidence / what remains |
|---|---|---|
| US-011 Register, login, logout | **Done (API)** | Better Auth 1.7.18 on Drizzle; TC-008 passes (sign-up, session, /me, sign-out, wrong password, hashed storage, HttpOnly + SameSite=Lax + Secure cookies on https). UI built (login/register/recovery form) but **not exercised in a real browser** - the sandbox cannot reach Neon |
| US-012 Rate limiting and session hardening | **Done** | Better Auth DB-backed limiter (10 sign-ins/min per address) + 5 failures per address+e-mail per 10 min; generic atomic DB limiter for recovery routes; TC-009 passes |
| US-013 Authorisation guard and repository pattern | **Done** | `withAuth` derives the user from the session only, 401 unauthenticated, same-origin check on mutations, owner-scoped repositories, ESLint blocks DB imports from routes/pages; foreign rows are never distinguishable (404/no effect) |
| US-014 Isolation test suite | **Done** | 17 tests: every user route attacked by a second user; forged and missing sessions get 401; route manifest vs files under `src/app/api` enforced; every table with `user_id` must be registered. **Mutation-tested**: removing owner scoping makes 6 isolation tests fail |
| US-015 Profile and settings | **Done (API); UI unexercised in a browser** | PRD defaults, BR-01 bounds, IANA validation, optimistic concurrency (409), unknown keys rejected (no `userId` smuggling) |
| US-016 Onboarding | **Done (API); wizard unexercised in a browser** | Resumable step, privacy acknowledgement required to complete, skip-to-defaults; ends at Today (placement does not exist yet) |
| US-017 Recovery codes | **Done** | 10 single-use codes (50 bits each), HMAC-hashed at rest, regeneration invalidates old codes, generic failure (no enumeration), rate limited, reset revokes all sessions |
| US-018 Registration lockdown | **Done** | First account always allowed; `REGISTRATION_ENABLED=false` then returns 403 for everyone else (TC-016) |

## Decisions and deviations
1. **User ids are `text`, not `uuid`** (Better Auth's native format). `docs/04-database.md` assumed uuid for `user.id`; all `user_id` foreign keys are therefore text. Event/attempt ids (client-generated UUIDv7) are unaffected.
2. **Contracts split:** server configuration moved to `@baka/contracts/env`; the default entry is browser-safe. The leak check caught the env schema (variable names only, no values) being bundled for the browser, which is how this was found. It now also ignores one known name-only getter in Better Auth's client build.
3. **Two limiter tables:** `rate_limit` (Better Auth, `/api/auth/*`) and `app_rate_limit` (ours, recovery routes and per-identifier sign-in). `docs/04` listed one.
4. **Indexes** starting with `user_id` added on session, account and recovery_code.
5. **Test timeout** raised to 30 s (password hashing plus an in-memory Postgres per test on a 1-CPU runner).

## Not verified (needs a deployment)
- The login/onboarding/settings screens in a real browser against Neon.
- That Better Auth works over the Neon HTTP driver in production (the adapter runs with `transaction: false`; tests use PGlite, which is a different driver).
- Accessibility audit of the new screens (scheduled in US-071).

## Environment variables introduced
`BETTER_AUTH_SECRET` (>= 32 chars, required at runtime), `REGISTRATION_ENABLED` (default `true`; set `false` after creating your account). Existing: `APP_URL`, `DATABASE_URL`, `TICK_HMAC_SECRET`, `LOG_LEVEL`.

## Sprint 1 definition of done
- [x] Isolation suite covers every user-owned endpoint; no route can ship unclassified
- [x] Registration lockdown works
- [ ] Sign-in, onboarding and settings exercised on a deployed preview (needs the GitHub push + Vercel)
