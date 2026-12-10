# Tasks

## 1. Academic setup

- [x] 1.1 Build catalog-backed institutional/career choices, subject year filters and preview; test loading, empty, retry and stale-response behavior before implementation.
- [x] 1.2 Add additive career/follow persistence; test preservation of existing statuses/follows, ten-career limit and partial-save retry before implementation.

## 2. Entry and continuation

- [x] 2.1 Add the authenticated route, post-registration handoff, skip header and settings link; verify safe contribution return paths, no-write skip and signed-out guard in tests.

## 3. Integration evidence

- [ ] 3.1 Run frontend tests, lint, typecheck, token verification, production build and strict OpenSpec validation; preserve logs.
- [ ] 3.2 Capture real browser before/after evidence at 1440 and 390, verify save/reload, skip and failure recovery; state untested gaps.
- [x] 3.3 Finish independent correctness review and resolve confirmed findings; record the outcome here.

## Review outcome

- Independent read-only review found no blocking defects; two edge cases were corrected with failing-then-passing tests: preserve career API validation errors and resolve one bounded local catalog rename. Scoped re-review confirmed both fixes without further findings.
- The repository's CLI reviewer could not authenticate (`Login canceled`); a separate fresh-context Devin session performed the review instead.

## Workflow follow-up

- Open against main as HyNuwa; owner merges. Archive this change only after merge, in a separate PR.
