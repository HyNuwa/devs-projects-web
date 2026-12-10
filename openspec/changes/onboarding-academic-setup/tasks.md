# Tasks

## 1. Academic setup

- [x] 1.1 Build catalog-backed institutional/career choices, all-subject selection without plan/year controls and preview; test loading, empty, retry and stale-response behavior before implementation.
- [x] 1.2 Add additive career/follow persistence; test preservation of existing statuses/follows, ten-career limit and partial-save retry before implementation.

## 2. Entry and continuation

- [x] 2.1 Add the authenticated route, post-registration handoff, skip header and settings link; verify safe contribution return paths, no-write skip and signed-out guard in tests.

## 3. Integration evidence

- [x] 3.1 Run frontend tests, lint, typecheck, token verification, production build and strict OpenSpec validation; preserve logs.
- [x] 3.2 Capture real browser before/after evidence at 1440 and 390, verify save/reload, skip and failure recovery; state untested gaps.
- [x] 3.3 Finish independent correctness review and resolve confirmed findings; record the outcome here.

## Review outcome

- Independent read-only review found no blocking defects; two edge cases were corrected with failing-then-passing tests: preserve career API validation errors and resolve one bounded local catalog rename. Scoped re-review confirmed both fixes without further findings.
- The repository's CLI reviewer could not authenticate (`Login canceled`); a separate fresh-context Devin session performed the review instead.
- Production browser testing reproduced duplicated `#mi-carrera` after retry. Success and skip now use native document navigation; a failing-then-passing regression covers exact continuation and the independent reviewer found no remaining defect in this fix.
- Owner clarified that year filters are forbidden too: removed the controls/state/styles, added a failing-then-passing no-selector regression, and updated all planning artifacts. Independent scoped review found no remaining defect.
- Automated review confirmed that catalog materias with a null code cannot be followed. They now remain visible but disabled with an honest explanation; a failing-then-passing test covers both regular and optional materias and successful career-only save. Cross-tab full replacement is an existing API limitation (also in settings), not redesigned in this frontend-only change.

## Verification notes

- Frontend suite: 167 files / 1440 tests passed. Lint, typecheck, production build and strict OpenSpec validation passed; full logs are ignored under `.audit-logs/onboarding/`.
- Global token verification reports 8 existing violations outside this diff; changed frontend files have zero token violations. The design detector reported only advisory typography items. `graphify` is not installed in this environment, so no graph update ran.
- Real Chrome + production frontend/API/PostgreSQL 18 passed registration and safe contribution skip, published catalog choices, live rename, offline failure, genuine partial follow failure/retry, preserved career statuses/follows, reload persistence, idempotency, single-fragment settings save/skip, unsafe-return fallback, and genuine backend validation text. Final selector-free 1440/390 screenshots and recording verify no overflow, keyboard focus, cross-year subjects selected together, preview updates and successful save. Unchanged backend edge cases were not repeated after the controls-only removal; their prior real runtime evidence is retained.

## Workflow follow-up

- Open against main as HyNuwa; owner merges. Archive this change only after merge, in a separate PR.
