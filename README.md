# Baka English Academy

A personal, installable (PWA) English academy that works for free. Planning documents (00-12) are delivered separately; the sprint reports are in `docs/sprint-0/`. Sprint 0 report: `docs/sprint-0/README.md`.

## Quick start

```bash
corepack enable   # or: npm i -g pnpm
pnpm install
cp .env.example apps/web/.env.local   # set APP_URL; DATABASE_URL optional until Neon exists
pnpm dev                              # http://localhost:3000
pnpm check                            # format, typecheck, lint, tests, build, bundle-leak check
```

Layout: `apps/web` (Next.js), `packages/domain` (pure rules), `packages/contracts` (Zod), `workers/tick` (scheduler), `spikes/` (throwaway experiments), `drizzle/` (migrations).
Conventions follow planning doc 09-standards.
