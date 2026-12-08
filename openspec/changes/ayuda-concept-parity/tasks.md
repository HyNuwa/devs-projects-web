## 1. Specify and verify current behavior
- [x] 1.1 Read audit, concept artboards, approved product specs and reputation rules; confirm no overlapping open PR.
- [x] 1.2 Add deterministic help, footer, search and chip regression tests; observe RED.

## 2. Recompose help
- [x] 2.1 Add help-local hero/index/sections and preserve all Normas content with summary and Sí/No panels.
- [x] 2.2 Replace points table with illustrated earning rows and all ten actual level/unlock cards; include event earning rules.
- [x] 2.3 Add accurate searchable FAQ, empty result recovery, related links and the spec-authorized footer entry.
- [x] 2.4 Fix the public profile mobile chip; register illustration reuse.

## 3. Verify and deliver
- [x] 3.1 Run focused tests, full frontend unit suite, lint, typecheck, production build and strict spec validation.
- [x] 3.2 Inspect desktop/mobile screenshots and kero measurements, including applicable empty/error/signed-out states; publish evidence on an orphan asset branch.
- [x] 3.3 Open one Spanish-body PR, wait for green CI and mergeability, address findings, stop servers and report without merging.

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
- Complete local unit run: 153 files passed, two failed only the three obsolete presentation assertions (1,334 passed, three failed); all 37 touched tests pass after updating those assertions. No local full-suite green result is claimed for the earlier run. CI run `47986929738` on corrected commit `bd6697b` passed all six jobs: lint-typecheck, unit, build, migrations, backend-e2e and ui-e2e. PR #229 was observed `MERGEABLE` / `CLEAN`, with no reviews requesting changes. This documentation-only closure is checked again by CI before handoff.
- Evidence is on orphan branch `pr-assets/ayuda-slice10`, immutable commit `ad0864371d46e473a675258b834a1f1e41b0d34d`. Comparisons contain original concept, baseline and after; all eleven mobile viewport PNGs are exactly 390×844. FAQ empty results, profile missing/error, 120 focus checks and reduced motion are included. No screenshot is in the implementation branch.
- Browser sessions and all servers started for this task are stopped. The isolated source snapshot and local API fixture never accessed a database or real credentials. The graphify refresh was attempted but did not complete; no pre-existing graphify-out graph was present in this worktree.

Risk: none. No authentication, privacy behavior, persisted data, backend contract, dependency or deployment changes.

## Owner feedback — PR #229

Owner: "le quitaria eso de credencial devs". Remove the public-profile eyebrow only, retain all other content, and verify avatar/identity alignment at 1440 and 390×844. The earlier Mi espacio delta explicitly requires this label, so this change carries the narrowly revised full public-profile requirement; archive it after #228 rather than modifying that separate archive PR.

- [x] R1 Remove the eyebrow, update the regression assertion and verify RED → GREEN plus desktop/mobile alignment.
- [x] R2 Append updated profile captures to the existing orphan asset branch without force-push, update profile evidence, restore the fixture environment and stop servers.

R1 evidence: observed RED, then 13/13 profile tests GREEN; lint, typecheck, production build and strict spec validation pass. Identity/avatar vertical-center delta is 0px at 1440 and 1px at 390×844; the level chip remains one line at 14px. Kero has zero hard faults, text contrast 0/38 and 0/37, and control contrast 0/1 at each width. No other profile content changed.

R2 evidence: orphan branch fast-forward `ad0864371d46e473a675258b834a1f1e41b0d34d` → `91000100d82490624b8084383a1999d4ce9720df`, with 12 appended R2 files and all prior evidence retained. The fixture-created `apps/frontend/.env.local` is restored to its original absent state. New temporary files are under the plain system-temp directory `ayuda-label-r2`; no junctions were created. Browser and both fixture/frontend servers are stopped.

Delivery gate: wait for the latest source head to have green CI and be mergeable, without merging. Its final immutable CI receipt and current capture links are recorded in the PR body after checks finish, rather than committing a self-invalidating CI-status update.
