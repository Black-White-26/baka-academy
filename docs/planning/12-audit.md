# 12 - Documentation Audit Report

Audit date: 2026-11-21. Method: automated consistency checks over the structured planning data (the same data generated 06, 07, 08, 10) plus manual review of the narrative documents.

## 1. Automated checks

| Check | Result | Detail |
|---|---|---|
| Every feature has a requirement | PASS |  |
| Every requirement (feature) has >= 1 story | PASS |  |
| Every story has acceptance criteria | PASS |  |
| Every story has a sprint (0-8) | PASS |  |
| Every story has tasks | PASS |  |
| Every sprint has a goal | PASS |  |
| Every dependency references an existing story | PASS |  |
| No story depends on a later sprint | PASS |  |
| Every feature and NFR has >= 1 test case | PASS |  |
| Every story has >= 1 test case | PASS |  |
| Test cases reference existing stories | PASS |  |
| Every feature has a free-mode statement | PASS |  |
| Every P0 story is scheduled in an MVP sprint | PASS |  |
| No sprint above 37 SP | PASS | [] |
| Risk register has >= 9 mandated risks (min list covered) | PASS |  |

## 2. Manual verification

| Audit item | Result | Evidence |
|---|---|---|
| Every feature has a requirement | PASS | F-01..F-26 map to FR-01..FR-26 (01-prd.md section 5) |
| Every requirement has stories with criteria and a sprint | PASS | Traceability matrix in 08-qa.md |
| Dependencies documented | PASS | Per story in 06; overview and critical path in 07 |
| Database entities support features | PASS | Entity mapping table in 04 section 3 (Achievement intentionally removed) |
| API endpoints support operations | PASS | 05 sections 2.1-2.11 cover each feature; offline attempts via sync endpoint |
| Screens cover journeys J-01..J-10 | PASS | Journey table in 01 lists screens; all S-01..S-31 specified in 02 |
| Security requirements addressed | PASS | 03 section 11, US-011..014, US-047, US-072, TC-004/009/011/049/074 |
| Tests cover critical requirements | PASS | 81 test cases; every feature, NFR and story has >= 1 |
| Architecture decisions justified | PASS | ADR-001..020 in 11 |
| No feature missing from backlog | PASS | all 26 features have stories; post-MVP items listed as INIT-2 |
| MVP separated from later releases | PASS | INIT-1 vs INIT-2; P2 stories marked droppable |
| Verified package versions and free-tier limits | PARTIAL | Verified 2026-11-20 (see 03 section 2). **Unverified**: Turso free numbers, GitHub Actions minutes, Cloudflare KV/cron quotas, Sentry/Resend terms, Gemini OpenAI-compatible URL and model IDs - each has an owning story |
| Contradictions | RESOLVED / FLAGGED | C-01..C-14 in 00-overview.md section 4.8; each has a resolution or a decision in 11 |

## 3. Free-mode verification (every MVP feature works with zero AI calls)

| Feature | Works with zero AI? | Free-mode behaviour |
|---|---|---|
| F-01 Platform foundation (repo, CI, DB, PWA shell, deploy) | Yes | No AI involved. |
| F-02 Authentication & sessions | Yes | No AI involved. |
| F-03 Profile, settings & onboarding | Yes | No AI involved. |
| F-04 Ownership & isolation | Yes | No AI involved. |
| F-05 Curriculum & lessons | Yes (degraded) | All content is curated/stored; zero AI. |
| F-06 Exercise engine & attempts | Yes | Deterministic grading; zero AI. |
| F-07 Learning engine | Yes (degraded) | Pure rules over stored data; zero AI. |
| F-08 Placement test | Yes (degraded) | Objective skills auto-scored; writing/speaking use rubric self-assessment + objective checks; confidence reduced. |
| F-09 CEFR estimate & promotion | Yes (degraded) | Model-independent algorithm. |
| F-10 Exam engine | Yes (degraded) | Banks are curated; writing/speaking via rubric self-assessment in free mode. |
| F-11 Class calendar & recurrence | Yes | No AI involved. |
| F-12 Attendance & recovery | Yes (degraded) | Recovery lesson built from stored content; zero AI. |
| F-13 Reminders & Web Push | Yes | No AI involved. |
| F-14 AI gateway | Yes (degraded) | Gateway off = free mode; all learning features still work. |
| F-15 Teacher personas & preferences | Yes (degraded) | Persona selection and static persona UI/canned phrases work offline; generated text needs AI. |
| F-16 AI conversation | Yes (degraded) | Degrades to scripted dialogues/role-play drills (stored); live chat unavailable. |
| F-17 Mistake notebook & corrections | Yes (degraded) | Exercise-derived mistakes with stored explanations; AI corrections optional. |
| F-18 Personalised homework | Yes (degraded) | Free mode selects/assembles from stored exercises; AI-generated variants optional. |
| F-19 Voice | Yes (degraded) | Browser STT/TTS or typed input; no AI. |
| F-20 Vocabulary notebook & SRS | Yes | Local scheduling algorithm; zero AI. |
| F-21 Diary & conversation summaries | Yes (degraded) | Diary works with rubric checklist; AI feedback/summaries optional (extractive fallback). |
| F-22 Analytics & monthly reports | Yes | Deterministic from events; AI narrative optional. |
| F-23 Offline & sync | Yes | No AI involved. |
| F-24 Data export, deletion & retention | Yes | No AI involved. |
| F-25 Privacy notices & consent | Yes | No AI involved. |
| F-26 Content pipeline | Yes | No AI at runtime; AI may draft content offline under human review. |

Verification procedure: E2E test TC-026 runs the entire learning loop with no keys configured; TC-048 forces provider exhaustion and asserts the typed free-mode result; TC-055 asserts the chat degrades to scripted role-play.

## 4. Completed sections
All 13 files of the requested structure exist: README, 00-12, project-status.

## 5. Missing information
- Q1 learner level and first language; Q2 capacity; Q3 content authorship (00 section 4.4).
- Unverified third-party free terms listed above.
- Concrete content licensing decisions (sources of CEFR descriptors, open-licensed texts) - to be settled in CT-001/CT-005.
- Final choice of date library and package manager (spikes).

## 6. Unresolved decisions
D-01..D-13 in 11-decisions.md await approval.

## 7. Inconsistencies found and fixed during authoring
- Initial sprint draft put the vocabulary core in Sprint 2 while the brief places it in Sprint 6; resolved by engine v1/v1.1/v2 staging (C-02) and moving US-025 to Sprint 7.
- Sprint load exceeded capacity in S3-S5 and S5-S8 in the first draft; resolved with 9 sprints (D-01).
- One story lacked a test case (US-007); TC-081 added.

## 8. Residual risks (top 5)
R-10 content production; R-08 disengagement; R-05 placement accuracy; R-11 Neon compute exhaustion; R-12/R-07 reminder reliability. See 10-risks.md.

## 9. Recommendations
1. Answer Q1-Q3 before Sprint 2; start CT-001 (A1 content) in parallel with Sprint 0.
2. Treat the S0 spikes (US-004, US-009, US-010) as go/no-go gates for hosting and scheduler choices.
3. Re-verify all free-tier limits monthly and before release (TC-079).
4. Consider Postgres row-level security after MVP if multi-user opens.
5. Calibrate placement items from real attempts after ~30 responses per item (PM-07).
