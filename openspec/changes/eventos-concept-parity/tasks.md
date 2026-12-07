## 1. Discovery and baseline
- [x] 1.1 Read the six concepts, audit and existing event specs; capture real-data baseline at both viewports.

## 2. Recompose event screens
- [x] 2.1 Recompose hero, Lista/Mes controls, grouped cards and mobile listing; retain filters and pagination.
- [x] 2.2 Recompose month grid and selected-day panel with dots and thumbnails; retain routes and navigation.
- [x] 2.3 Recompose ficha flyer, real-data tiles, organizer and mobile action ordering; preserve interest and registration behavior.
- [x] 2.4 Improve form option cards, cat tips and native date/time affordances with deterministic fallback tests.

## 3. Verification and delivery
- [ ] 3.1 Run strict OpenSpec validation, lint, typecheck, unit tests and production build; retain local logs.
- [ ] 3.2 Capture after/concept comparisons and measure screens and states with kero-audit at both viewports.
- [ ] 3.3 Push source and orphan assets branches, open one Spanish PR and wait for green CI and mergeability without merging.

## Verification log

- Baseline: main 1d3dd24, eight real-database captures at 1440x900 and 390x844; source restored byte-for-byte after capture.
- Test-first: four new component scenarios failed before implementation (87 existing scenarios passed); event suites then passed 234/234.
- Existing full frontend suite passed 1300/1300 before the visual correction batch; final full run is pending.
- Final scoped calendar regression: 15/15 pass, including month navigation, busy-day dialog and previous-month entries.
- Frontend lint, TypeScript and production build passed locally; final audit and CI are pending.
- One PR is required by the dispatched slice; the cohesive four-screen UI unit intentionally exceeds the advisory 400-line slice budget.

- Final full frontend run: 147 suites and 1300 tests passed. Final kero matrix: 30 screens/states, zero hard failures; the matrix exposed shrinking mobile filter targets (34x44), reproduced by a real-browser assertion. A non-shrinking rail fixes the root cause; the same assertion now measures all controls at least 44x44 and confirms off-screen filter activation. Scoped kero recheck pending.

