## 1. Discovery and baseline
- [x] 1.1 Read the six concepts, audit and existing event specs; capture real-data baseline at both viewports.

## 2. Recompose event screens
- [x] 2.1 Recompose hero, Lista/Mes controls, grouped cards and mobile listing; retain filters and pagination.
- [x] 2.2 Recompose month grid and selected-day panel with dots and thumbnails; retain routes and navigation.
- [x] 2.3 Recompose ficha flyer, real-data tiles, organizer and mobile action ordering; preserve interest and registration behavior.
- [x] 2.4 Improve form option cards, cat tips and native date/time affordances with deterministic fallback tests.

## 3. Verification and delivery
- [x] 3.1 Run strict OpenSpec validation, lint, typecheck, unit tests and production build; retain local logs.
- [x] 3.2 Capture after/concept comparisons and measure screens and states with kero-audit at both viewports.
- [x] 3.3 Push source and orphan assets branches, open one Spanish PR and wait for green CI and mergeability without merging.

## Verification log

## 4. PR review follow-up
- [x] 4.1 Add the real-data sidebar location, balance the three data tiles and split the date/time heading without a leading separator.
- [x] 4.2 Present native date/time inputs as single select-like fields with readable values, one icon and accessible native/keyboard fallback.
- [x] 4.3 Make the mobile featured item compact and reserve a non-overlapping action area for list and detail without hiding the shared footer.
- [x] 4.4 Capture actual 390x844 top/middle/bottom viewports for list and detail, including geometry checks against the BottomBar.
- [x] 4.5 Re-run regression checks and kero, update the existing orphan assets branch and Spanish PR body, and wait for green mergeable CI without merging.

### Review request

The coordinator requested: “The side card lacks the concept's \"DÓNDE\" block”, “balance them (one row of 3, or 2x2 with a real fourth tile)”, “format date and time so no line starts with a separator”, “Style them like the concept's selects (one field, one icon, readable value …), keeping native pickers/validation and keyboard access underneath”, a compact mobile featured event, and viewport-height screenshots at top/middle/bottom proving that fixed actions do not cover content. Same branch, no rebase, no force-push and no merge.

### Review verification log

- RED: two location/field-presentation scenarios failed while 45 existing scenarios passed. A later real-browser transition reproduced retained list scrolling (650px) on entry to the detail; two scrollport component regressions then failed before the mount-ref correction.
- GREEN: 235 event tests passed before the two keyboard/picker and two scroll regressions were added; final focused runs passed 65 form tests and 72 listing/detail/dock tests. Browser checks passed native keyboard editing, denied-picker fallback, native target height, route-entry scroll, the interest hash target and restoration of normal scrolling on Home.
- Mobile viewport captures: six actual 390x844 images at top/middle/bottom, with paired pre-review captures. Featured height is 185px, versus 703.98px before review. Content ends at y=688, dock occupies 688–760, raised upload begins at 762 and BottomBar at 783. The footer remains reachable; no shared shell markup changed.
- Kero: all 30 screen/state combinations completed, zero hard failures, 0/1700 low text contrast (9 over-image texts excluded), 0/51 low control contrast, 0/177 missing focus, 0/1301 low state contrast, no small targets, JavaScript errors or reduced-motion failures. The unchanged shell location chip accounts for 30 12px warnings; native-field presentation is additionally verified in-browser.
- Lint, TypeScript, strict OpenSpec and graphify update passed. The first full frontend run passed 1302 tests but timed out one untouched ExamForm scenario at its existing 10s limit; the final complete run with three workers passed 148 suites and 1305 tests (638.05s), followed by a successful production build. No unrelated test or timeout configuration was modified.
- Assets updated by fast-forward on the existing orphan branch, commit d3d5586344ee3041fa721f64e25c6d6915ddc671, 80 images including viewport review comparisons. The Spanish PR body links concept/main/current images, the six viewport pairs and identical-input form pairs, with audit denominators and measurement limitations.
- Source commit 21be17e passed all six checks in run 47752247324 and PR #223 was MERGEABLE/CLEAN. The first ui-e2e attempt failed an immediate focus-restoration assertion in the unchanged material-upload dialog; one bounded re-run on the same source commit passed. No unrelated code or test was changed. This documentation-only closure is checked again before handoff, with no merge, approval, rebase or force-push.
- Owned frontend/backend listeners (45280/45281) and the isolated PostgreSQL cluster (55487) were stopped. The pre-existing untracked .atl directory remains untouched. OpenSpec archive remains deferred until after merge.

### Original verification log

- Baseline: main 1d3dd24, eight real-database captures at 1440x900 and 390x844; source restored byte-for-byte after capture.
- Test-first: four new component scenarios failed before implementation (87 existing scenarios passed); event suites then passed 234/234.
- Existing full frontend suite passed 1300/1300 before the visual correction batch; final full run is pending.
- Final scoped calendar regression: 15/15 pass, including month navigation, busy-day dialog and previous-month entries.
- Frontend lint, TypeScript and production build passed locally; final audit and CI are pending.
- One PR is required by the dispatched slice; the cohesive four-screen UI unit intentionally exceeds the advisory 400-line slice budget.

- Final full frontend run: 147 suites and 1300 tests passed. Final kero matrix: 30 screens/states, zero hard failures; the matrix exposed shrinking mobile filter targets (34x44), reproduced by a real-browser assertion. A non-shrinking rail fixes the root cause; the same assertion now measures all controls at least 44x44 and confirms off-screen filter activation. Scoped kero recheck pending.


- Delivery: PR #223, https://github.com/HyNuwa/devs-projects-web/pull/223. Source commit 5b39e74 passed all six CI jobs (lint-typecheck, unit, backend-e2e, migrations, build, ui-e2e) in run 47745663035; no merge or approval performed.
- Assets: orphan commit 1c7d16970b40791840e13c4b931648330f2a2cc3 on pr-assets/eventos-concept-parity-20261207, 54 screenshots/comparisons linked from the Spanish PR body.
- Kero closure: 30 screen/state combinations; 0 hard failures, 0/1707 low text contrast, 0/75 low control contrast, 0/177 missing focus indicators, 0/1308 low hover/focus state contrast, no small targets or horizontal page overflow. Existing 12px shell location label remains outside the changed surface; 9 over-image text instances are not contrast-measured.
- Real-browser mobile actions: interest DELETE/PUT and save PUT/DELETE returned 200; original fixture state restored; registration URL retained. No production credentials or paid APIs used.
- This completion-record commit is documentation-only; its CI is checked again before handoff. Archive remains a separate PR after merge.
