# US-010 Timezone library spike - result

Rule under test (ADR-011): a nonexistent local time shifts **forward** across the gap; an ambiguous local time resolves to the **first** occurrence. Fixtures: US/EU/Australian DST changes, a 30-minute DST shift (Lord Howe), leap day, series moved between zones, UTC+14 and UTC-12. Script: `spikes/tz/run.mjs` (`pnpm --filter @baka/spike-tz spike`).

| Library | Fixtures passed | Notes |
|---|---|---|
| **@js-temporal/polyfill 0.5.1** | **14 / 14** | `disambiguation: "compatible"` implements the rule exactly; `"reject"` detects gaps/overlaps for the schedule-editor warning (S-14) |
| Luxon 3.7.2 | 12 / 14 | Shifts forward across gaps correctly but returns the **second** occurrence for ordinary fall-back overlaps (NY 01:30, Paris 02:30); would need manual offset logic |

**Decision:** use the Temporal polyfill for recurrence materialisation (US-037). Risks: the polyfill is 0.x (pin exactly; the API follows the Temporal standard so a native switch is mechanical); package size is irrelevant because recurrence runs server-side (and client only for previews). Luxon is not adopted.
Next step in US-037: promote these 14 fixtures into `packages/domain` tests (TC-007) with the real materialiser.
