## 1. Access and recovery

- [x] 1.1 Pin new password visibility, requirements and presentation behavior with failing regression tests; preserve existing auth/redirect/rate-limit tests.
- [x] 1.2 Recompose login/register and verification/recovery/reset using the concept, responsive layout and honest benefits/steps.

## 2. Shared states and 404

- [x] 2.1 Pin state variants, recovery actions, caller retry and 404 search/links with failing tests.
- [x] 2.2 Register new owner illustrations; implement shared empty/error/connection designs and update contextual callers.
- [x] 2.3 Rebuild 404 with map cat, search and real suggested destinations.

## 3. Verification and delivery

- [x] 3.1 Run lint, typecheck, unit tests, design/asset checks, strict OpenSpec validation and production build.
- [x] 3.2 Capture before/after/concept comparisons and kero measurements at desktop/mobile for auth, 404 and shared cases; fix measured defects.
- [x] 3.3 Review the diff, publish screenshot assets outside the repo and prepare the Spanish PR evidence. Follow PR checks/reviews through green CI and mergeability as an external delivery checkpoint; do not merge or archive.

## Evidence

- Branch `HyNuwa/ui-parity-auth-404`, base `d02d82d` (`origin/main`); no open overlapping PR at start.
- Direct dispatched worker: no subagents/helpers, per dispatch instruction. Tests run locally with full logs in ignored `.audit-logs/` (exception to the default Devin test-run delegation).
- CodeGraph initialization did not finish; stopped its wrapper and used scoped source inspection. Engram project resolved correctly, but subsequent reads are blocked because the host session is unregistered; no invented session identity.

## Verification outcome

- New-rule RED: 15 failures in access/state/404 tests; one additional RED for the subject-scoped experience empty state.
- GREEN: 146 Vitest files, 1,281 tests passed (`vitest run --maxWorkers=4`, 287.76s). Initial suite failures were outdated assertions for the deliberately changed 404 heading/link and SVG-to-cat substitution; corrected and rerun.
- Frontend lint: 0 errors/warnings. Typecheck: exit 0. Production build: exit 0, 57.07s, after removing the temporary component-only route. Assets: 4 governed sources, 32 variants verified. Strict OpenSpec and diff whitespace checks pass.
- Kero: 20 desktop/mobile samples, zero hard faults; 0/438 text contrast failures, 0/30 control contrast failures, 0/254 small targets, zero text below 14px or horizontal overflow. Real keyboard focus: 84/84 application stops; 152 hover targets reached, six blocked by fixed bars/development overlay. Full forced-focus contrast remains unmeasured.
- Additional token check: seven identical baseline violations reproduced from `d02d82d` in temporary isolated source; outside this slice. Impeccable: 23 advisories, no blocker. Remaining Kero advisories concern inherited search headings/filter radii, conceptual spacing and touch-action defaults.
- Visual samples contain no fabricated records. Shared empty/error cases use a temporary component harness, removed before delivery; an unused/disconnected API port supplies actual failed-read states. No database, real credentials, paid API, deploy or Playwright dependency.
- Screenshot comparisons and JSON evidence published only on orphan branch `pr-assets/auth-states-concept-parity-20261206`, commit `5ed10a1eac85bdb68e301219982480a4afbf92cd`. Screenshots include 1440 and 390px for login, registration, recovery/reset/invalid link, verification, 404 and the shared state cases.
- Self-review: validation schemas, API payloads, rate-limit feedback and existing login/register/recovery return helpers remain intact; explicit retry callbacks are retained. Root UI e2e selectors follow the requested sentence-case sign-in action.
- Delivery checkpoint: PR creation, final CI/review outcomes and mergeability are recorded on the PR rather than in a source commit that would immediately invalidate its own CI result. Archive is deferred until after merge, in a separate PR.
- Risk: auth-form presentation and shared UI only; no session/security/persistence/dependency contract changes. Existing behavior is pinned by the auth, suspension, rate-limit, return-path, caller retry and full-suite checks.
