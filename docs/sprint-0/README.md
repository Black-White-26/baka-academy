# Sprint 0 - Foundation: status report

Date: 2026-11-21. Scope: US-001..US-010 (29 SP). Everything marked **Done** was executed and verified in the build sandbox (`pnpm check` green: format, typecheck, lint, 28 tests, production build, client-bundle leak check). Items marked **Needs you** require accounts or devices that an offline sandbox does not have.

| Story | Status | Evidence / what remains |
|---|---|---|
| US-001 Repo and tooling | **Done** | pnpm workspace, strict TypeScript (6.0.3), ESLint 10 flat config with import-boundary rules, Prettier, Vitest, shared `domain` + `contracts` packages |
| US-002 CI | **Done (not yet run on GitHub)** | `.github/workflows/ci.yml` runs the same `pnpm check` plus a Postgres migration job and drift check. **Needs you:** push to GitHub; verify action versions (see file header) |
| US-003 Database and migrations | **Partial** | Drizzle schema + generated migration + test applying it to a real Postgres engine (PGlite) pass. **Needs you:** create the Neon project, set `DATABASE_URL`, run `pnpm db:migrate` |
| US-004 PWA shell | **Done locally** | Verified in headless Chromium: manifest valid, 3 icons served, service worker activates and controls the page, offline navigation shows the fallback page, update banner implemented, skip-link is first focus. **Needs you:** install test on Android Chrome, desktop Chrome and iOS Safari home screen; Lighthouse on the preview URL |
| US-005 Design tokens and layout | **Done** | Tokens from docs/02-ux.md (light/dark/reduced-motion), 44 px targets, focus rings, skip link, responsive shell. axe audit scheduled in US-071 |
| US-006 Config and secrets | **Done** | Zod-validated env (fails fast with a readable list), `.env.example`, `check:bundle` proves server-only names/secrets are absent from client files |
| US-007 Logging, errors, health | **Done** | JSON logger with redaction (keys and key-shaped values), request ids, problem+json helpers, `/api/v1/health`, global error boundary |
| US-008 Deploy and rollback | **Partial** | `migrate.yml` + `docs/runbooks/deploy-rollback.md`. **Needs you:** connect Vercel, add secrets, run and time one rollback drill |
| US-009 Scheduler spike | **Partial** | Worker prototype (cron, KV gate, HMAC refresh), signed `/api/internal/tick`, tests incl. a simulated 24 h day: <= 25 app wake-ups instead of 1,440. **Needs you:** deploy the Worker and measure Neon compute for 48 h (procedure in `docs/sprint-0/US-009-scheduler.md`) |
| US-010 Timezone spike | **Done** | `docs/sprint-0/US-010-timezone.md`: Temporal polyfill 14/14, Luxon 12/14 -> ADR-011 resolved |

## Findings that change the plan
1. **TypeScript 7 is not usable yet.** typescript-eslint 8.72 declares support for TypeScript below 6.1, so the repo pins **TypeScript 6.0.3** (decision D-13 anticipated this; fall back one major). Re-check when typescript-eslint supports 7.
2. **Serwist was not adopted.** A 60-line hand-written service worker covers US-004 and avoids coupling to Next 16's bundler. Revisit in US-068 if precache manifests become complex.
3. **The 14-day dependency rule is enforced by tooling** (`minimumReleaseAge` in pnpm-workspace.yaml). It resolved Next 16.4.5, not the 16.4.6 listed in the plan, because 16.4.6 was too new.
4. **Bug caught by the browser check:** the service-worker cache id was not being stamped (only the first placeholder was replaced), which would have stranded clients on old caches. Fixed and covered by a test.
5. Lighthouse, real-device tests, GitHub Actions and Vercel/Neon/Cloudflare were not available in the sandbox - see "Needs you".

## Resolved dependency versions (pinned, 2026-11-21)
next 16.4.5, react/react-dom 19.3.1, typescript 6.0.3, zod 4.6.7, drizzle-orm 0.45.4, drizzle-kit 0.31.11, @neondatabase/serverless 1.2.0, eslint 10.14.0, typescript-eslint 8.72.1, eslint-config-next 16.4.5, prettier 3.9.10, vitest 5.1.0, vite 8.3.6, @electric-sql/pglite 0.5.15, @js-temporal/polyfill 0.5.1, luxon 3.7.2 (spike only), @cloudflare/workers-types 5.20261107.1.

## Sprint 0 definition of done - what is still open
- [ ] Deployed preview URL installs as a PWA (needs Vercel)
- [ ] CI green on main (needs GitHub)
- [ ] Migration applied from CI to Neon (needs Neon + secret)
- [ ] US-009 measurement recorded in ADR-009
