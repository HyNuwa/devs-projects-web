## 1. Establish evidence
- [x] 1.1 Read audit/concepts/shared tokens and moderation specs; check open PRs and origin/main.
- [x] 1.2 Capture baseline and write deterministic regression tests; observe RED.

## 2. Align the five screens
- [x] 2.1 Align cases and anonymous review previews without changing author visibility or decisions.
- [x] 2.2 Align account avatars/filters/fields and appeal columns/fields.
- [x] 2.3 Add history chips and only backend-supported concept filters, preserving scope and pagination.

## 3. Verify and deliver
- [x] 3.1 Run focused/full unit tests, lint, typecheck, build and strict spec validation.
- [x] 3.2 Inspect before/after desktop/mobile screenshots and kero states; publish only on orphan asset branch.
- [x] 3.3 Push one PR with Spanish body, wait for green CI and mergeability, stop servers and report without merging.

## Evidence

- Baseline: origin/main c83bf9cdf9a3f4f53c1f97b5f4ae776bdef27957; no open PR at start.
- Explicit coordinator exception: run checks directly, no Devin or other helpers.
- Engram save/review rejected by host because session is unregistered; local artifacts preserve state.
- RED: six initial presentation/filter tests failed before implementation. The mobile header navigation assertion and appeal decision/explanation grid assertion each failed before their respective fixes. Logs: `.audit-logs/moderation-red.log`, `.audit-logs/header-red.log`, `.audit-logs/appeal-grid-red.log`.
- GREEN: all 91 moderation tests in eight files pass on final source (`.audit-logs/moderation-verified.log`, 41.35 seconds). This includes existing anonymity, permissions, reason validation, actions and overdue regressions.
- Full frontend lint and TypeScript pass. Strict OpenSpec validation passes. The Impeccable detector returned an empty findings array. Its pre-existing stale design sidecar was not modified.
- Fresh PostgreSQL 18 instance bound to loopback port 55411, migrated database `moderation_slice11_e2e`, backend 3311 and frontend 3310. Only synthetic test records were created, and the actual backend served every ready/empty response; no ready-data mocks or real credentials were used. Error states were induced by aborting moderation requests. Signed-out `/admin` routes redirect to sign-in as before.
- Kero: 40 screen/state/viewport reports (five screens × ready/empty/error/signed-out × two sizes), zero hard faults, zero small targets, zero failing text pairs out of 1,891 measured texts and zero failing controls out of 99 measured controls. Body background grid removed only during measurements and restored for captures. No page overflow. Shared 12px labels and advisory spacing/line-length findings are retained rather than rewriting the shared system.
- Keyboard: 240 actual Tab presses, 240 focus-visible elements with a visible outline/ring or native field caret. Zero uncaught page errors; zero console errors on the final ready-page load. Reduced motion uses the existing global 0.01ms durations (501 elements checked on Historial); exhaustive hover-state contrast was not measured.
- Evidence: orphan `pr-assets/moderation-slice11`, immutable commit `149082ae2c915b0342c30b3f79b18993d72fb606`, 135 files, including original concepts, before/after viewport and full-page images, mobile detail viewports, ten comparison boards and kero/focus JSON. No images are in the implementation tree.
- The browser, app servers and dedicated PostgreSQL instance are stopped. Source baseline captures were made by temporarily reading the four panels from the base commit and restoring the exact implementation files; no user files or existing database were touched.
- History exclusions: no free-text search or actor picker because the backend accepts UUID filters but supplies no compatible search/actor lookup. Course shift/professor/condition are not invented because the moderation detail endpoint does not select them. Returned academic year, recommendation and anonymity state are shown.
- Production frontend build succeeds (13.7 seconds compilation, all 45 static pages generated); existing Next workspace-root warning remains. Backend build and all migrations succeeded against the dedicated instance. `graphify update .` completed, rebuilding the ignored graph with 16,452 nodes and 32,792 edges.
- The first full local run finished with 154 files passing and only the newly added header assertion failing while baseline bytes were temporarily loaded for captures (1,343/1,344 tests). Final focused checks pass; the complete suite is repeated on stable final bytes. No green result is claimed for the initial full run.
- PR #231: https://github.com/HyNuwa/devs-projects-web/pull/231. The original `sm` breakpoint for the existing staff-role label was retained after self-review; this does not change either requested screenshot viewport. Its dedicated 11 tests and lint pass.
- Final complete local run: **155/155 files, 1,344/1,344 tests pass**, 319.46 seconds (`.audit-logs/unit-final.log`). No files were swapped during this stable run. Lint, typecheck, production build, strict spec validation and the focused moderation suite pass.
- CI run `47995557849` on `c24a2f013a272485025e7439f1f298a665ebc161`: all six jobs pass, GitHub reports `MERGEABLE / CLEAN`, and there are no reviews requesting changes. The final closure commit retains this evidence; its fresh CI result and mergeability are recorded in the PR body after completion rather than adding another self-invalidating status commit. No merge or approval was performed.

Risk: none. Presentation-only changes; no authorization, anonymity policy, persisted format, dependency or shared API behavior changes.
