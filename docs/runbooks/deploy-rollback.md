# Deploy and rollback runbook (US-008)

## One-time setup (free plans, no card)
1. **GitHub:** create a private or public repo; push `main`; protect `main` (PR + green CI).
2. **Neon:** create a project (Postgres). Copy the pooled connection string.
3. **Vercel (Hobby):** import the repo, set Root Directory to `apps/web` and enable "Include source files outside of the Root Directory" (the workspace packages live outside it); framework preset Next.js; install command `pnpm install --frozen-lockfile`. Verify these settings on the first preview deploy.
4. **Environment variables** (Production and Preview): `APP_URL`, `DATABASE_URL`, `TICK_HMAC_SECRET`, `LOG_LEVEL`. Use a Neon **branch** URL for Preview.
5. **GitHub secrets:** environment `production` with `DATABASE_URL` (used by `migrate.yml`).
6. **Cloudflare:** see `docs/sprint-0/US-009-scheduler.md`.

## Release
Merge PR -> CI green -> Vercel production deploy; `migrate.yml` applies new migrations when `drizzle/**` changed. Migrations are expand/contract, so app-before-migration and migration-before-app are both safe.

## Rollback (target <= 10 minutes)
1. Vercel dashboard -> Deployments -> select the last good production deployment -> **Promote to Production** (instant, no rebuild).
2. Do **not** roll the database back; migrations are backward-compatible for one release. If a migration itself is faulty, ship a corrective forward migration.
3. Verify `/api/v1/health` returns `ok` and the PWA loads. The service worker revalidates on each visit, so clients pick up the older build.
4. Record the incident in docs/project-status.md.

## Drill (required to close US-008)
Deploy a trivial change, promote the previous deployment, time it, record the duration here: ______ minutes.

## Checks after any deploy
Health endpoint ok; manifest reachable; offline fallback loads in a fresh incognito window after one visit; tick endpoint rejects unsigned requests (401).
