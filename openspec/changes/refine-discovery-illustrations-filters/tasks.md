## Implementation

- [x] 1.1 Capture baseline error/populated/empty/mobile filters and concept images at both widths.
- [x] 1.2 Pin illustration sizing, mobile hero presence and stable catalog layout with regression evidence; observe RED before the presentation fix.
- [x] 1.3 Implement responsive error artwork, compact mobile heroes and aligned stable filters without changing behavior.

## Verification and delivery

- [x] 2.1 Run focused/full unit tests, lint, typecheck, production build and strict OpenSpec validation; keep full logs ignored.
- [x] 2.2 Measure all changed routes/states with kero at 1440x900 and 390x844; verify filter geometry, focus and recovery; fix scoped findings.
- [x] 2.3 Publish concept/before/after comparisons on orphan pr-assets branch and prepare the Spanish PR evidence. PR creation, green CI/reviews and mergeability are external delivery checkpoints recorded on the PR, not a source edit that invalidates its own checks. Do not merge or archive.

## Evidence

- Base: origin/main at 3ae7716; no open PRs at task start. Branch: HyNuwa/ui-error-states-followup.
- Direct dispatched worker, no helper agents per task instruction; local checks are the exception to Devin delegation. Engram project resolves correctly but reads/writes are unavailable because the host session is not registered; no identity was invented.
- Root cause: error artwork capped at 128px, breakpoint-hidden hero wrappers, and items-end on fields with variable catalog feedback heights.
- Bounded visual correction: reduce the reserved static feedback line to 20px, hide the floating publish shortcut over expanded filters, and enlarge the pre-existing 20px subject link hit area flagged by kero on the populated experiences page. Recovery actions keep their normal flow and 44px targets.

## Verification outcome

- RED: two initial component failures for responsive error sizing and reserved accessible catalog feedback. Correction RED: two classifieds failures and one subject-link target failure. Browser baseline: 21 failed geometry assertions across 18 samples.
- GREEN: 147 frontend Vitest files / 1,296 tests, 334.61s; focused suite 85/85 and final classifieds 24/24. Existing retries, catalog recovery, URL filters, saved-view sign-in destinations, search and non-server icons remain covered.
- Frontend ESLint with zero warnings, TypeScript, production build, backend build, asset checks, strict OpenSpec validation and whitespace checks pass. Typecheck initially caught an unsupported Testing Library option in a new test; removed it and reran typecheck and that file successfully. Next retains its pre-existing multiple-lockfile root warning.
- Kero: 18 samples (normal with data, empty, error, signed-out saved view, loading and failed catalogs) at 1440x900 / 390x844. Zero hard faults: 0/990 low-contrast texts, 0/46 low-contrast controls, 0/644 small targets, no horizontal overflow or page JavaScript errors. Keyboard sampling: 216/216 visible-focus stops. Geometry: 42/42 checks pass, including unchanged form height/control positions from catalog loading to ready at both widths.
- Mobile illustration blocks are 112px high. Search bottoms are 602.56px (Experiencias) and 404px (Clasificados), above the fixed 783px navigation edge. Desktop filter control/button tops all equal 594.5px in the loading sample.
- Remaining inherited advisories: 198 sub-14px text observations across samples (baseline 226), spacing/radius/touch-action/heading recommendations. No new 10.5/11px copy. Complete keyboard traversal, forced hover/focus-state contrast and full reduced-motion reload sweep remain explicitly unmeasured.
- Real normal states use private PostgreSQL 18 on an unused port, repository seed and two local-only demo records. Baseline uses an isolated source snapshot of 3ae7716 with the same database. Error/catalog cases inject 503 responses; the experiences empty response is deterministic. No real credentials, production data, paid API, deploy or added Playwright dependency. All owned servers/database are stopped.
- Evidence lives only on orphan branch pr-assets/discovery-followup-20261206, commit 89b7e1446ecd34f2a11f59bea378e08f3c055344: concept/before/after comparisons, viewport/full-page captures and raw kero/geometry JSON. Product source contains no screenshots.
- Graphify and CodeGraph refreshed. Manual diff review confirms the existing form submission and shared recovery paths remain unchanged; only visibility of the obstructing mobile publish shortcut changes while filters are expanded.
- Risk: none — presentation/accessibility only; no public API, security, persisted format, concurrency or dependency changes. Rollback: revert this cohesive follow-up without migrations or unrelated recovery.

## CI follow-up

- Initial CI passed lint/typecheck, unit, backend e2e, migrations and build. UI e2e exposed an outdated selector: the desktop note-overlap test selected the newly added hidden mobile image first, so its sibling note lookup returned null instead of measuring the visible desktop artwork.
- Updated the existing test to select the visible artwork and added deterministic browser regressions for both compact mobile heroes/search bounds and the desktop catalog-error filter baseline. No product code or screenshot bytes changed in this correction.
- Local `e2e run tests/layout-defects.e2e.ts --retries 0`: 5/5 tests pass, 65.86s including isolated app startup, using the private `_e2e` database. The original desktop note separation remains asserted, not skipped.
- Final native assessment and CI/review/mergeability evidence are retained on PR #221; do not merge or archive this change in this PR.
