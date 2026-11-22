# 09 - Development Standards

## 1. Principles
Strict TypeScript; rules live once in `packages/domain`; contracts live once in `packages/contracts`; the server is authoritative; free mode must always work; small PRs.

## 2. Folder structure (monorepo, pnpm workspace - package manager to confirm in US-001)
```
/
  apps/web/                  Next.js app
    src/app/                 routes (UI) and api/v1/** route handlers
    src/server/              services, repositories, ai/ (gateway), auth, jobs
    src/client/              hooks, offline (outbox, cache), components
  packages/domain/           pure rules (no I/O, no framework imports)
  packages/contracts/        Zod schemas + inferred types
  packages/content/          curated content, validator CLI, seeds
  workers/tick/              Cloudflare Worker (cron, KV, HMAC)
  drizzle/                   generated SQL migrations (committed)
  docs/                      this documentation set
  .github/workflows/         ci.yml, deploy.yml, backup.yml
```
Dependency rules (enforced by lint/import-graph test TC-077): `domain` imports nothing but `contracts`; `contracts` imports nothing; `apps/web` may import both; route handlers must not import the DB client (only services/repositories do); client code never imports `server/`.

## 3. Naming
Files `kebab-case.ts`; React components `PascalCase.tsx`; types/interfaces `PascalCase`; functions/variables `camelCase`; constants `UPPER_SNAKE`; DB tables/columns `snake_case`; routes plural nouns; event types `snake_case`; IDs prefixed in docs only, UUIDv7 in DB; test files `*.test.ts` next to source.

## 4. TypeScript
`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`; no `any` (lint-enforced; escape hatch needs a comment and issue link); Zod parse at all boundaries; discriminated unions for states and results; exhaustive `switch` with `never` check; no default exports except Next-required files.

## 5. Components and state
- Server Components by default; `"use client"` only for interactivity (exercise runner, chat, calendar).
- Server state: fetch via typed client generated from contracts; invalidate by key. Local UI state: `useState`/`useReducer`. Offline state: Dexie stores only (outbox, content cache, drafts). No global state library until two features demonstrate the need.
- Exercise grading in the client imports `domain` graders (offline) but the server re-grades (authoritative).
- Components are accessible by construction (labels, roles, focus management); every state (loading/empty/error/offline/free-mode) is implemented before a screen is "done".

## 6. API conventions
Per 05-api.md: envelope, problem+json, cursors, idempotency, version checks. A route = `withAuth(validate(schema, handler))`; handlers are thin and call services; services return typed results (Result/Error codes), never throw for expected cases.

## 7. Errors and logging
- Domain errors have stable `code`s; mapped to problem+json in one place.
- Logs: JSON with `ts, level, requestId, userId (hash), route, durationMs, code`; **never** log bodies for auth/AI/provider routes, secrets, message content or transcripts; redaction layer tested (TC-081, TC-049).
- Levels: error (actionable), warn (degradation, provider failover), info (lifecycle), debug (off in production).

## 8. Time and IDs
All instants UTC; conversions only at the UI edge using the chosen library (ADR-011); never compute with local `Date` arithmetic in domain code; tests use an injectable clock.

## 9. Git workflow
Trunk-based with short-lived branches from `main`; protected `main` (PR + green CI, no force push). Branch names `feat/US-0XX-short-title`, `fix/...`, `chore/...`, `docs/...`. **Conventional Commits**: `feat(domain): ...`, `fix(api): ...`, include story ID in the body or footer (`Refs: US-027`). Squash merge; PR title = final commit message. Releases tagged `vMAJOR.MINOR.PATCH`.

## 10. Pull request template
```
## What / Why  (story IDs, requirement IDs)
## Changes
## Tests added/updated (TC IDs)
## Checklist
- [ ] Acceptance criteria met           - [ ] Free mode verified
- [ ] Route added to isolation manifest - [ ] Contracts updated
- [ ] Migration expand/contract safe    - [ ] A11y checked
- [ ] No secrets/content in logs        - [ ] Docs/backlog updated
## Screenshots / recordings
## Rollback plan
```

## 11. Code review checklist
Correctness vs acceptance criteria; business rule lives in `domain` and nowhere else; ownership enforced via repository; input validated; error codes and statuses consistent; idempotency for events; no N+1; transaction boundaries; time handling; privacy (no PII in logs); keys never handled outside vault; accessibility; tests meaningful (not just coverage); naming; dead code; docs.

## 12. Documentation standards
Markdown + Mermaid; one source of truth per fact (this folder); each ADR has context/decision/consequences/alternatives; update docs in the same PR as behaviour changes; requirement -> story -> test traceability kept in 06/08; dates in ISO format; externally verified facts carry a "verified on" date.

## 13. Environment setup (target outcome; commands finalised in US-001)
Prerequisites: current Node LTS, package manager (pnpm), Git, a Neon account (free), a Vercel account (Hobby), a Cloudflare account (free), a GitHub account. Steps: clone -> install -> copy `.env.example` -> provision Neon branch -> run migrations and content seed -> start dev server -> run tests. Generating secrets: `KEY_ENCRYPTION_KEY_V1` (32 random bytes base64), `BETTER_AUTH_SECRET`, `TICK_HMAC_SECRET`, VAPID key pair. First user created through the guarded setup page, then `REGISTRATION_ENABLED=false`.

## 14. Security coding rules
Never import the DB client in routes; never return stored secrets; validate provider base URLs (https, no private ranges, no redirects); treat user text and model output as untrusted; no `dangerouslySetInnerHTML` without a sanitiser; dependency additions require justification and a 14-day maturity check.
