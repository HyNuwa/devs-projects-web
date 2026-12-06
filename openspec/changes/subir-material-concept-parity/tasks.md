## 1. Implementation
- [x] 1.1 Observe failing presentation tests and preserve existing publication regression coverage.
- [x] 1.2 Recompose the subject, single-file and metadata flow using the shared visual system.
- [x] 1.3 Verify validation, contextual subject, optional metadata and all publication outcomes.

## 2. Verification and delivery
- [x] 2.1 Run strict OpenSpec validation, lint, typecheck, unit tests and production build.
- [x] 2.2 Capture before/after desktop and mobile evidence alongside concepts; measure normal, empty, error and signed-out states with kero-audit.
- [x] 2.3 Open one Spanish-body PR, wait for green CI and mergeability, and do not merge or archive.

## Review refinement
- [x] 3.1 Move evidence to orphan pr-assets/ui-subir and remove docs/ui-parity/subir-material from the PR.
- [x] 3.2 Group and sort real subject placements, retain filtered grouping, and display real mobile career/year context.
- [x] 3.3 Add colored type/file icons, a viewport-fixed mobile publish action and a single title requirement label; add counters only for existing maximum limits (none exist).
- [x] 3.4 Re-measure both viewports, update Spanish PR comparisons, and wait for green CI and mergeability without merge or history rewriting.

## Log

- Scope: slice 5b, owner goal "la app deberia asemejarse lo mas posible al concepto que tenia de la UI". Backend confirmed singular FileInterceptor. Work is performed by the dispatched worker without helper agents as explicitly instructed.
- RED: short-flow presentation failed against the wizard (10 existing tests passed); keyboard chooser persistence failed before its fix. GREEN: 18 focused tests passed. The full frontend suite passed 139 files / 1249 tests with two workers; the last added keyboard regression passed in the focused run. An initial unrestricted run during a concurrent build timed out in three unrelated tests; the bounded full run passed without changing those tests.
- Lint, TypeScript and production build passed; OpenSpec strict validation and git diff whitespace checks passed. Graphify updated successfully. Impeccable detector reported only size/radius advisories against its stale design sidecar, no blocking findings.
- Production browser: real isolated PostgreSQL 18 on port 4640, backend 4642, frontend 4641. Actual single-file publication succeeded and a readback preserved subjectId, PARCIAL, academicYear 2025 and TARDE. Login redirect retained subjectId. No production credentials or external paid APIs used.
- Kero: upload normal, empty form, no search matches, subject-load failure and file rejection at both widths: 0 low text contrast / 896 text samples and 0 low control contrast / 55 measured controls; no overflow or locked zoom. Existing mobile shell warnings remain (skip link and footer Inicio target; one 12px location label). Signed-out redirects to unchanged login: 0 low text contrast / 23 text samples, but 4 low-contrast field boundaries / 4 measured controls across both viewports and 4 undersized mobile targets. Those pre-existing access/shell findings are explicitly reported, not represented as a clean whole-app audit.
- Keyboard: 16 real Tab stops remained visible; all 10 changed-form stops showed a 3px outline. Reduced-motion reload: 0 running form animations. Clean production console after reload and actual upload: 0 errors. Forced hover/focus contrast across every control was not measured.
- Evidence: docs/ui-parity/subir-material contains the untouched concept captures and local before/after captures as lossless WebP. The shared focus shell is retained instead of copying the concept's inert modal backdrop; mobile retains accessible sizing rather than the concept's tiny controls.
- Delivery: PR https://github.com/HyNuwa/devs-projects-web/pull/216, implementation commit 29e06fb. All six checks passed in run 47596964853 (lint-typecheck, unit, backend-e2e, migrations, build, ui-e2e); GitHub reports MERGEABLE. No merge or approval performed. Local frontend/backend/PostgreSQL and the named browser session were stopped; the generated upload file was removed and the pre-existing untracked .atl directory was preserved. This documentation-only evidence update is checked again before handoff.


- Review update: screenshots and README removed from the application tree; image-only orphan branch pr-assets/ui-subir is published (8ad2b99), with no shared history with main. Validation notes and current comparisons are in PR 216. Numeric codes are ordered inside real career/year groups; title/description have no existing maximum, so counters are omitted.
- Review checks: 22 focused tests and 140 files / 1254 full frontend tests passed; lint, TypeScript, production build and strict OpenSpec validation passed. Mobile fixed-bar keyboard clearance was reproduced and corrected, with 0/10 form focus stops covered afterwards. CI for the review commit remains a delivery condition.
- Review delivery: commit 9ff1b7a passed all six CI jobs in run 47601071436 and PR 216 is CLEAN/MERGEABLE with no outstanding reviews. No merge, approval, rebase or force-push was performed. The final documentation-only completion record is checked again before handoff.

## 4. Owner review: dialog and destination
- [x] 4.1 Implement accessible intercepted dialog, direct-load catalog fallback and origin dismissal.
- [x] 4.2 Add real faculty destination scoping with linked-subject precedence and reset on change.
- [x] 4.3 Verify dialog navigation, focus, scoping, login retention and responsive audit; update external assets and PR body.

- Owner-review verification: accessible intercepted dialog and real faculty scoping are covered by 28 focused frontend tests and 5 HTTP/service tests. The complete local frontend suite passed 141 files / 1260 tests; backend Jest passed 39 suites / 335 tests and Vitest passed 58 files / 512 tests. Six deterministic browser tests cover header, subject, home/BottomBar, focus, dismissal, direct load/reload, faculty changes and login subject retention.
- Owner-review visual evidence: production audited at 1440x900 and 390x844 across eight dialog states, plus the unchanged signed-out login; all modified-dialog hard checks pass. A real 24-stop keyboard walk never escaped the dialog or went under its publish bar, and restored focus to the initiating subject link. Reduced-motion and clean-console probes pass at both sizes. Comparisons and denominators are in PR 216; screenshots are image-only orphan commit 4a2c7c6 on pr-assets/ui-subir. CI readiness is recorded in the PR body, with no merge or approval.

- CI correction: the intercepted slot fetched its catalog before a request boundary, so a build without a live backend tried to prerender the catalog and failed. Match the direct route's existing await connection() boundary. A RED/GREEN regression covers both routes; the production build is repeated with the API deliberately stopped. Runtime dialog composition and screenshots are unchanged.
