# US-009 Scheduler spike - what exists and how to finish the measurement

**Built:** `workers/tick` (cron every minute, KV key `next_due_at`, HMAC-signed call to `/api/internal/tick`, signed `/refresh` to pull the next tick forward), pure gate logic with tests, app-side verifier with replay protection. Simulated day: <= 25 wake-ups instead of 1,440.

**Not yet proven (needs accounts):** that Cloudflare free cron fires every minute, that the KV free quotas suffice (1 read/minute; writes only on change), and the real Neon compute consumption.

## Procedure (about 30 minutes of setup, then 48 h of observation)
1. `cd workers/tick && npx wrangler kv namespace create GATE` -> paste the id in `wrangler.toml`.
2. Set `APP_TICK_URL` in `wrangler.toml` to the deployed app; `npx wrangler secret put TICK_HMAC_SECRET` with the same value as the app's env.
3. `npx wrangler deploy`. Confirm in the Worker logs that ticks occur hourly (not every minute).
4. After 48 h read Neon's console "Compute hours" and "Active time". Record: CU-hours/day with the gate.
5. Optional control: temporarily set the gate to always tick, measure 2 h, and extrapolate to show the saving.
6. Write the numbers into ADR-009. **Go** if projected tick consumption <= 60 CU-hours/month; otherwise take a fallback (ADR-009/ADR-002 alternatives).
