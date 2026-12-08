## 1. Contract and regression coverage
- [x] 1.1 Update the closed account-menu requirement and define personal-space composition.
- [x] 1.2 Observe failing tests for menu destinations, public filters, badge filters and submission status counts.

## 2. Personal-space implementation
- [x] 2.1 Add shared Mi espacio navigation and real-data account summary.
- [x] 2.2 Recompose settings, preserving edit/upload/customization/career operations.
- [x] 2.3 Recompose public profiles with cards, tabs, scoped stats and subject summaries.
- [x] 2.4 Recompose progress with lime cards, two columns and badge filters.
- [x] 2.5 Add the private contributions page with filters, status counts and real side panels.
- [x] 2.6 Record illustration provenance and compatibility navigation.

## 3. Verification and delivery
- [x] 3.1 Run focused tests, frontend suite, lint, typecheck, build and strict OpenSpec validation.
- [x] 3.2 Capture before/after and concept comparisons at 1440x900 and 390x844; run kero including empty, error and signed-out states.
External delivery remains owned by this worker: publish evidence to an orphan assets branch, open one Spanish-body PR, wait for green CI and mergeability, and do not merge.

## Verification notes

- RED: menu tests failed 7/18; type/status/public/badge filter regressions failed 3/29 before implementation.
- Focused behavior checks: 59/59, plus account summary and settings checks 4/4. The expanded focused run passed 72/72; the subsequent legacy-anchor and profile check passed 11/11.
- First frontend suite: 150/153 files, 1312/1321 tests passed under concurrent graph extraction and build; the failures were in unchanged event/review/exam form suites. Their bounded rerun with two workers passed 91/91. The final full-suite rerun passed 153/153 files and 1321/1321 tests with two workers.
- Kero: 48 screen/state/viewport combinations; all static hard faults, small targets and overflow corrected. The account dropdown received an explicit focus outline after the native focus walker flagged it; the scoped confirmation passed at both sizes. Final totals: 0/2412 low text contrast, 0/28 low control contrast, zero small targets or overflow, 0/695 low hover/focus states and 0/10 missing focus indicators in the walker sample.
- Engram writes are unavailable because this Codex host session is unregistered; no alternate identity was invented. Verification runs remain inline per the dispatch prohibition on helper workers.


- Historical `/profile/me#mis-envios` now redirects to the dedicated contributions page (observed RED then GREEN); the public-editor deep link remains supported.
- Candidate lint (zero warnings), typecheck, production build and strict OpenSpec validation passed. Next emitted its existing workspace-root inference warning.
- Screenshot evidence is published separately on an orphan assets branch, not in the implementation tree. OpenSpec archive is deferred until after merge.

- Badge-filter regression: the section observer used to mark earned badges seen even when Por ganar hid them; observed RED, then guarded the existing seen write by the active filter. This preserves the once-only animation for the first earned-group view.

- The final post-fix regression set passed 39/39 across five files; lint, typecheck and production build passed again after the badge visibility guard.

## PR review follow-up
- [x] R1 Recompose normal/custom public profiles as one credential, with an owner-only preview bar, compact avatar/level chip and a 2x2 in-card stat grid; preserve C7.
- [x] R2 Add counted contribution tabs, existing material category styling, explicit Ver actions and circular compact badge grids.
- [x] R3 Replace private status chips with count tiles and submission rows with type icon, subject/date, actual actions and moderation reason.
- [x] R4 Recapture every before image from an isolated origin/main snapshot, including MenuAvatar on the main homepage, and exact 390x844 Perfil/Mis aportes viewports.
- [x] R5 Re-run kero and local checks, and append the refreshed evidence on the existing assets branch.

External delivery gate: update PR 227 and confirm green CI plus mergeability before reporting completion; never merge.

### Follow-up verification evidence

- Deterministic RED: credential/row tests and the missing material resourceType failed before implementation. Final focused frontend checks passed 24/24. Backend integration checks passed 33/33 and SubmissionsService unit checks passed 3/3.
- The first full frontend run found two accessible labels without a separator between status and count; explicit accessible labels fixed both. The final full suite passed 153/153 files and 1326/1326 tests (535.51s, two workers). Final frontend lint, typecheck and production build passed; backend lint/typecheck/build and strict OpenSpec validation passed.
- Current Kero review: 20 combinations at 1440x900 / 390x844, including visitor, empty, error and signed-out private states. Results: 0/1498 low text contrast, 0/11 low control contrast, 0/418 low hover/focus states, 0/32 missing focus indicators; no small targets or overflow. The borderless corrected-file input was fixed and confirmed. Non-hard warnings remain in the report rather than being claimed as zero.
- Every before image came from the complete frontend archived at origin/main 7d7058c3d732c1e59bb63ad9e9182122848f9b87; MenuAvatar was opened on its homepage. Exact 390x844 Perfil, customized Perfil and Mis aportes viewport PNGs supplement separate full-page captures. Evidence was appended without force-push at pr-assets/mi-espacio-concept-parity, commit 3c9dad921e47989de8a6e81bcda2ea0a655b6620.
- All three app servers and the disposable PostgreSQL 18 cluster were stopped. Scratch deletion was rejected before execution; the exact path and dependency-junction warning are retained in the local delivery report for the coordinator. No cleanup workaround was attempted.

- CI exposed an unchanged upload-dialog test reading focus synchronously after navigation, while UploadNavigationProvider restores it in requestAnimationFrame. Two CI attempts reproduced the same immediate assertion failure. The test now polls for the exact same originating-link focus, with no timeout sleep, skipped assertion or production-code change. The complete upload-dialog file passed locally: 6/6, 83.67s including startup, against the same disposable database.

## Owner composition follow-up
- [x] O1 Separate cover, compact identity/actions and one counter row following the owner-provided profile reference, preserving C7 and existing cosmetics.
- [x] O2 Align contribution chips, titles, metadata and bottom actions across cards in a row.
- [x] O3 Keep mobile submission-type navigation in one scrollable row with a visible cue and 44px targets.
- [x] O4 Refresh viewport comparisons and Kero evidence, run checks and append assets; external delivery requires green CI and mergeability, without merging.

Owner direction: "En lugar de colocar toda la información dentro de un banner gigante, separaría la portada de la identidad. viste que en el banner estan los contadores de aportes experiencias o materias bueno eso lo bajaria a abajo mas compacto ... asi como el concepto". The owner reference is design evidence, not shipped banner artwork. Use a new disposable temp cluster and no dependency junctions.

Owner follow-up proof: 4/26 RED tests before implementation, then 26/26 focused and 153 files / 1328 full-suite tests passed (545.88s). Rendered card-track deltas were 0px across each desktop row; counters were 52px high and avatars 88px / 64px. All five mobile type tabs shared one y coordinate, 44px targets and 358px/677px viewport/content widths. The initial min-content expansion was fixed and the confirmation showed no page overflow. Kero: 20 combinations, 0/1438 low text contrast, 0/9 low control contrast, 0/417 low state contrast and 0/32 missing focus, with no small targets or overflow. An approved existing cosmetic grid is the sole mechanical detector advisory.

Final owner-follow-up lint, typecheck, production build, focused tests and strict OpenSpec validation passed. A generated Next dev validator was caught mid-write during concurrent dev/build; normal Next regeneration and serialized build/typecheck passed without changing tracked configuration. Graphify updated successfully. Evidence was appended as 320ece7dba79cdf94b490648b2aaa6906ff653fd (parent 3c9dad921e47989de8a6e81bcda2ea0a655b6620), without force-push. All owned servers and PostgreSQL are stopped. The new temporary directory contains zero reparse points; policy blocked its deletion, so the exact path is retained in the delivery report. CI confirmation remains the external gate before worker completion.

## Owner round 3
- [x] P1 Recompose the personal credential without metric rows, retaining the separate cover, owner actions and C7 exclusions.
- [x] P2 Add real public helpfulness totals/card counts and verified public contribution totals; only published undeleted materials contribute, including FINAL files.
- [x] P3 Reuse the subject MaterialCard for public-profile materials, with subject links, file context, shared icons, helpfulness, functional sort and expansion controls.
- [x] P4 Verify regressions and responsive captures/Kero, append assets and prepare the PR body.

External gate: update PR 227 and confirm green CI plus mergeability before worker completion; do not merge.

Owner request: "creo que queda mejor asi, pero quitamos los aportes experiencias y tutorias, solo dejamos me sirvio pero que sea parte de la informacion de la izquierda osea la personal con un corazon asi es mas representativo. en la parte copia el estilo y no olvides los iconos, osea igual eso ya lo habiamos hecho antes creo el estilo de cartas esas ya lo teniamos definidas asi q reusalas como se ven en el concepto".

Coordinator correction: "No. My instruction was wrong: C4 excludes Me sirvió only on final EXPERIENCES and reviews, not on FINAL material files. Follow academic-resources/trust as it is: include FINAL materials in the real helpfulness total and keep the heart on FINAL material cards exactly as the shared card shows it. No profile-only exclusion, no change to material voting elsewhere. Experiences shown on the profile carry no Me sirvió."

Round-3 verification: frontend RED 1/12 and API RED 1/4 before their implementations (the first API launch lacked its dummy JWT and did not count as RED). API public/profile/contribution/customization passed 34/34, including FINAL material votes, nonpublic/foreign exclusions and signed-only counts. Frontend full suite passed 154 files / 1332 tests; final shared-card/profile/subject/search checks passed 45/45. Backend full unit suite passed 39 suites / 335 tests. Lint, typecheck, production builds and strict OpenSpec validation passed. Kero: 20 cases, 0/1608 low text contrast, 0/21 low control contrast, 0/451 low state contrast, 0/37 missing focus, no small targets or overflow. Shared card rows align at 0px deltas. The mobile level-name grouping was confirmed; credential counters are absent and the single total matches 24 stored fixture votes. Assets appended at b82c41a828d6e00b8fd11646ec8bfe62049e1a76, parent 320ece7dba79cdf94b490648b2aaa6906ff653fd, without force-push. Servers and PostgreSQL are stopped; no junctions were used.

Temporary cleanup was rejected by execution policy before execution. The sole new scratch path and the zero-junction check are in the local delivery report; no deletion workaround was attempted.

The first full CI backend run passed 964/965 cases and found one legacy `/users/:id` public-profile allowlist that still expected the old field set. The alias intentionally uses the same public projection; its exact allowlist now includes only the two approved public summary fields, retains every privacy assertion, and explicitly checks the new account's real zero counts. The targeted alias suite passed 4/4 (18.21s). No production or UI code changed in this correction.
