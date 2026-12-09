## 1. Private following

- [x] 1.1 Capture baseline Mochila/materia views and observe failing HTTP/UI tests for the new owner-only follow behavior.
- [x] 1.2 Add the private relation and reversible PostgreSQL 18 migration, proving up/down/up and cascades without changing existing rows.
- [x] 1.3 Implement authenticated follow/unfollow/view and paginated derived counts; verify owner isolation, visibility, idempotence and monotonic visit time through HTTP.
- [x] 1.4 Implement Mochila followed-subject tiles and the materia-page toggle with honest states; verify rendered controls and existing dashboard/navigation regressions.
- [x] 1.5 Run lint, typechecks, unit/integration tests, builds and strict OpenSpec validation; update graph data and inspect kero-audited before/after captures for both screens and viewports.
- [x] 1.6 Open PR2 against PR #235's branch with Spanish body and orphan assets, disclose the authorized novelty-clock fallback, and observe green CI plus mergeability without merging.

## Product decision

Coordinator confirmed on 2026-12-08: "Mostly yes: count only currently public materials and public experiences, not a moderation feed, and exclude restored items. One change: use the moment the item first became public, not createdAt, so something that sat in revisión previa and got published after my last visit still counts as new. If the schema already has a published/visible-since timestamp use it; if not, fall back to createdAt and say so in the PR rather than adding a column just for this."

Schema verification found no first-public timestamp in Material/CourseReview/ExamExperience; use the authorized createdAt fallback and disclose the older-pending limitation.

## Observed verification

- HTTP RED: missing owner-only endpoints; GREEN: five PostgreSQL HTTP scenarios, plus six saved-material regressions (11/11).
- Counts RED: missing resourceCount/noveltyCount; GREEN: public-only grouped counts with the approved createdAt fallback.
- Visit RED: missing route; GREEN: authenticated non-following visit, clearing novelty and monotonic timestamp.
- Migration: PostgreSQL 18.1 up/down/up and both deletion cascades, 2/2, using a rolled-back disposable schema.
- UI RED: missing follow controls; GREEN: six follow-state scenarios and existing dashboard/subject/menu regressions, 37/37.
- Backend Jest 336/336 and Vitest 512/512 passed; both production builds and typechecks passed; both lints passed. Initial unrestricted frontend suite hit unrelated form timeouts under simultaneous builds/graph extraction; the bounded-worker full rerun passed 1367/1367 across 157 files.
- Mobile visual inspection caught the new full-row follow control splitting the existing paired actions; grid ordering now preserves the upload/review pair with follow below. Final build and 37 focused regressions passed.
- Graphify update and absolute-path CodeGraph sync passed; strict OpenSpec validation passed. All 28 settled before/after state/viewport measurements passed with zero hard findings, zero low text contrast out of 1959 measured texts and zero low control contrast out of 52 measured controls. New tile text is at least 14px and its links declare touch-action. CI remains pending.

- Capture readiness correction: the first screenshot of a hidden browser tab could show loading even when the subsequent DOM audit had settled. Rebuilt the actual PR1 baseline and recaptured all four before views; final captures require the expected state, no loading text and a fresh painted screenshot. No loading screenshot is used as a populated comparison.
- Assets are isolated on orphan branch `pr-assets/mochila-pr2`, immutable commit `812c7e77c8b079668e896c169a40d224530a5b8d`; no captures are committed to the source branch.

## Coordinator alignment correction

- Request: "Reviewed PR #236 captures, looks good. One fine-alignment fix on this PR before PR3: on the subject page at 1440, 'Dejar de seguir materia' (and its 'Seguir materia' state) is shorter and uses smaller text than 'Escribir reseña' and 'Subir material' next to it; make the three buttons the same height and type size so the row aligns. Then continue with PR3."
- Root cause: the private-space control used 44px/14px tokens while the adjacent shared large Buttons used 48px/16px. All follow states now reuse the actual shared Button with size=lg and variant=outline, including signed-out/loading/retry.
- Observed RED: both followed and signed-out size expectations failed (2 failed, 4 passed). GREEN: all 37 focused dashboard/subject/menu regressions pass; lint, typecheck, production build and graph updates pass. At 1440px, real browser measurements prove all three controls are 48px high with 16px text in both follow states. All state captures were refreshed, preserving 28/28 zero-hard measurements and contrast denominators 1959 texts/52 controls.
- Initial source head d5af36d had all six checks green in workflow_dispatch run 48168198835 and was mergeable; the aligned candidate requires its own fresh run before continuing. Stacked PRs do not automatically trigger this repository CI because pull_request.branches only contains main; use its existing workflow_dispatch, without editing CI.

## PR2 readiness evidence

- PR https://github.com/HyNuwa/devs-projects-web/pull/236 targets the preceding #235 branch. Aligned source commit 9ad61c5 passed all six CI jobs in workflow_dispatch run 48169573652 and was MERGEABLE/CLEAN. No merge or approval was performed.
- Coordinator-requested alignment is measured at 1440px in both states: follow, review and upload actions are all 48px high with 16px text. Refreshed immutable assets: 812c7e77c8b079668e896c169a40d224530a5b8d.
- Native assessment of the aligned range returned medium/under_budget, review_due=false; no review transaction or approval was created.
