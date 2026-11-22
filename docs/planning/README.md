# Baka English Academy - Documentation Package

**Status: DRAFT awaiting your approval. No application code has been written.** Facts about external services were verified on 2026-11-20; limits change, so each is dated and sourced.

## How to read this
| Order | File | Read it to... |
|---|---|---|
| 1 | `00-overview.md` | Understand scope, assumptions, contradictions found, open questions (Q1-Q3) |
| 2 | `11-decisions.md` | Approve or change the 13 decisions (Part A) and review ADRs (Part B) |
| 3 | `01-prd.md` | Requirements, business rules, journeys, KPIs |
| 4 | `02-ux.md` | Screens, flows, design system |
| 5 | `03-architecture.md` | System, AI gateway, security, infrastructure, diagrams |
| 6 | `04-database.md` / `05-api.md` | Schema and endpoints |
| 7 | `06-backlog.md` / `07-sprints.md` | Work breakdown and plan |
| 8 | `08-qa.md` / `09-standards.md` / `10-risks.md` | Quality, conventions, risks |
| 9 | `12-audit.md` / `project-status.md` | Consistency audit and current status |

## Traceability
Requirement (FR/NFR) -> Feature (F-nn) -> Story (US-nnn) -> Sprint -> Test case (TC-nnn): matrix in `08-qa.md`; story detail in `06-backlog.md`.

## Conventions
IDs: F-feature, FR/NFR-requirement, US-story, CT-content, TC-test, R-risk, ADR-decision, D-approval, Q-question, C-contradiction, BR-business rule, S-screen, J-journey. Priorities P0-P3. Estimates in story points.

## Rule
Implementation starts only after you explicitly approve the checklist in `project-status.md`.
