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
