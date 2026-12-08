## 1. Specify and verify current behavior
- [x] 1.1 Read audit, concept artboards, approved product specs and reputation rules; confirm no overlapping open PR.
- [x] 1.2 Add deterministic help, footer, search and chip regression tests; observe RED.

## 2. Recompose help
- [x] 2.1 Add help-local hero/index/sections and preserve all Normas content with summary and Sí/No panels.
- [x] 2.2 Replace points table with illustrated earning rows and all ten actual level/unlock cards; include event earning rules.
- [x] 2.3 Add accurate searchable FAQ, empty result recovery, related links and the spec-authorized footer entry.
- [x] 2.4 Fix the public profile mobile chip; register illustration reuse.

## 3. Verify and deliver
- [ ] 3.1 Run focused tests, full frontend unit suite, lint, typecheck, production build and strict spec validation.
- [ ] 3.2 Inspect desktop/mobile screenshots and kero measurements, including applicable empty/error/signed-out states; publish evidence on an orphan asset branch.
- [ ] 3.3 Open one Spanish-body PR, wait for green CI and mergeability, address findings, stop servers and report without merging.

## Evidence

- RED: missing FAQ implementation and absent footer link; the chip regression failed before moving it outside the narrow portrait column. Logs: `.audit-logs/ayuda-red.log`, `.audit-logs/ayuda-profile-red.log`.
- GREEN: all 23 focused help/footer/profile tests pass. Threshold/name tests compare all ten rendered cards with backend `RPG_LEVELS`; actual cosmetics were checked against `users/profile-options.ts` (do not advertise the descriptive table's unimplemented legendary listing).
- The full run exposed three obsolete presentation assertions in existing Normas/Puntos tests (old hero title, table roles and old personalization copy/destination). They were first reproduced in a focused RED run, then updated without weakening the content assertions; all 37 tests across the five touched test files now pass.
- Lint and TypeScript pass with zero warnings/errors. Production build succeeds, including the new FAQ route. Existing Next workspace-root warning remains unchanged.
- Kero: zero hard faults on the three signed-out help pages and ready/empty/error public profiles at both requested viewports; FAQ no-results also measured. Existing shell exceptions: 12px location label and 30px brand mark. Help text is at least 14px. Keyboard focus: 120 actual Tab presses, 120 visible changing indicators, measured with transitions frozen to avoid sampling an animation frame.
- Before images use an isolated source snapshot of origin/main `a388a75`; after images use a synthetic, read-only local API fixture without a database, credentials or production data. Viewport screenshots and full pages are separate. Artboards are unmodified owner data.
- The default-concurrency full frontend unit run was stopped after host-contention timeouts; a bounded two-worker run and the remaining delivery evidence are tracked separately. A focused repro of an affected existing EventForm test passes without code changes.
- No helper workers were launched, as required by the dispatch. Engram writes are unavailable because the host rejected the unregistered session; local OpenSpec artifacts retain recovery state.
- Native committed-range assessment: medium, `review_due: false`, `under_budget`; the pre-existing untracked `.atl/` registry was explicitly excluded using the native inventory hash. No candidate review or helper was started.

Risk: none. No authentication, privacy behavior, persisted data, backend contract, dependency or deployment changes.
