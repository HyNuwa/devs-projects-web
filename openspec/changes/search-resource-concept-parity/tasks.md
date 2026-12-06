## 1. Search composition

- [x] 1.1 Add deterministic regression coverage for result groups, highlighting, preserved URL state and related-experience scope/failure.
- [x] 1.2 Recompose search and its compact material/materia rows, controls and supporting content using the shared design language.

## 2. Resource popup

- [x] 2.1 Add regression coverage for author/context and adjacent result navigation while retaining existing public/focus/action tests.
- [x] 2.2 Recompose popup chrome, responsive action bar, canvas and community sheet without changing preview security or management behavior.

## 3. Verification and delivery

- [x] 3.1 Run strict OpenSpec validation, lint, typecheck, unit tests and production build; retain complete ignored logs.
- [x] 3.2 Capture before/after and concept comparisons at 1440px and 390px; run kero across populated, empty, error and signed-out states and record denominators.
- [x] 3.3 Prepare the verification report, Spanish PR body and visual evidence. Publishing/check monitoring is recorded in the PR, not as a pre-commit claim; do not merge or archive.

## Verification record

- RED observed for the new groups/author behavior and the missing search-parts module; GREEN: discovery suite 4 files / 39 tests. The retry test also observed RED before hiding unknown counts and replacing the incorrect loading summary on failure.
- Lint and TypeScript passed; frontend production build passed (existing multiple-lockfile warning); backend build passed for the isolated runtime. Strict OpenSpec validation passed.
- Full local frontend suite with two workers: 138/139 files and 1237/1239 tests passed. Two unchanged EventForm tests timed out/cascaded under load; its isolated recheck passed 31/31. Earlier ENOSPC and load-sensitive attempts are retained, not called clean passes. CI verifies the clean-environment full suite.
- Production kero: zero hard faults/overflow in 12 populated, empty and failed search/preview cases, across 1440x900 and 390x844, signed out. The two small mobile targets are unchanged global controls. Full denominators and advisory limits: `docs/validation/search-resource-concept-parity/README.md`.
- Real API stop/restart + Reintentar restored three parciales without altering the query/type/sort URL. Real keyboard Tab changed the focus indicator for 24/24 visited controls.
- Full ignored logs: `.audit-logs/ui-search/`. No paid APIs, production data or credentials used. OpenSpec archive remains a separate post-merge PR.
