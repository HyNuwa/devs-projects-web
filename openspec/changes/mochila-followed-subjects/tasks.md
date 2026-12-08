## 1. Private following

- [x] 1.1 Capture baseline Mochila/materia views and observe failing HTTP/UI tests for the new owner-only follow behavior.
- [x] 1.2 Add the private relation and reversible PostgreSQL 18 migration, proving up/down/up and cascades without changing existing rows.
- [x] 1.3 Implement authenticated follow/unfollow/view and paginated derived counts; verify owner isolation, visibility, idempotence and monotonic visit time through HTTP.
- [x] 1.4 Implement Mochila followed-subject tiles and the materia-page toggle with honest states; verify rendered controls and existing dashboard/navigation regressions.
- [ ] 1.5 Run lint, typechecks, unit/integration tests, builds and strict OpenSpec validation; update graph data and inspect kero-audited before/after captures for both screens and viewports.
- [ ] 1.6 Open PR2 against PR #235's branch with Spanish body and orphan assets, disclose the authorized novelty-clock fallback, and observe green CI plus mergeability without merging.

## Product decision

Coordinator confirmed on 2026-12-08: "Mostly yes: count only currently public materials and public experiences, not a moderation feed, and exclude restored items. One change: use the moment the item first became public, not createdAt, so something that sat in revisión previa and got published after my last visit still counts as new. If the schema already has a published/visible-since timestamp use it; if not, fall back to createdAt and say so in the PR rather than adding a column just for this."

Schema verification found no first-public timestamp in Material/CourseReview/ExamExperience; use the authorized createdAt fallback and disclose the older-pending limitation.

## Observed verification

- HTTP RED: missing owner-only endpoints; GREEN: five PostgreSQL HTTP scenarios, plus six saved-material regressions (11/11).
- Counts RED: missing resourceCount/noveltyCount; GREEN: public-only grouped counts with the approved createdAt fallback.
- Visit RED: missing route; GREEN: authenticated non-following visit, clearing novelty and monotonic timestamp.
- Migration: PostgreSQL 18.1 up/down/up and both deletion cascades, 2/2, using a rolled-back disposable schema.
- UI RED: missing follow controls; GREEN: six follow-state scenarios and existing dashboard/subject/menu regressions, 37/37.
- Backend Jest 336/336 and Vitest 512/512 passed; both production builds and typechecks passed; both lints passed. Initial unrestricted frontend suite hit unrelated form timeouts under simultaneous builds/graph extraction; a bounded-worker full rerun is pending.
- Mobile visual inspection caught the new full-row follow control splitting the existing paired actions; grid ordering now preserves the upload/review pair with follow below. Final build and 37 focused regressions passed.
- Graphify update and absolute-path CodeGraph sync passed; strict OpenSpec validation passed. Captures and CI remain pending.
