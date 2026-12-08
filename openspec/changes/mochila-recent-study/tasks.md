## 1. Private recent study

- [x] 1.1 Preserve PR2 baseline captures and observe failing owner-only HTTP tests and define executable migration roundtrip checks.
- [x] 1.2 Add the reversible relation and cleanup trigger; prove PostgreSQL 18 up/down/up, removal/deletion cleanup and preservation of existing rows.
- [x] 1.3 Implement authenticated record/read, serialized distinct retention and public visibility; prove owner isolation, reopening, concurrent cap/pruning, latest-three order and cleanup through HTTP.
- [x] 1.4 Integrate nonblocking signed-in tracking in both viewers and the shared-card continuation section; prove closed/anonymous/failed reads do not track, default card actions remain unchanged and continuation/retry work.
- [x] 1.5 Run lint, typechecks, unit/integration suites, builds, strict OpenSpec validation and graph updates; inspect measured 1440x900/390x844 before/after states with honest audit denominators.
- [x] 1.6 Open PR3 against #236 with Spanish body and orphan assets; observe all six CI jobs green on its exact head and mergeability, without merging or archiving.

## Confirmed retention policy

“Agreed: keep only the 20 most recently opened distinct materials per user, show the latest 3, delete older rows. Also drop a user's rows when the material is removed or the account is deleted.”

## Base

`HyNuwa/ui-parity-mochila-history` branches from `c07a22f6f245f0dec35bf58da22d7f020f3ea80a` (#236). Its six exact-head CI checks passed in run 48170407985 and the PR was MERGEABLE/CLEAN after the requested button-alignment correction.

## Observed implementation evidence

- Session/API RED: two HTTP scenarios failed on missing routes; GREEN: private no-store owner-only reads/writes, no public-field changes.
- Retention RED: concurrent distinct opens retained 24 rows rather than 20; GREEN: per-owner serialized upsert/prune, latest-three order and reopening, with six real PostgreSQL HTTP cases including unavailable content and removal races.
- Migration: PostgreSQL 18.1 up/down/up, distinct key/indexes, account/hard-material cascade, soft deletion/REMOVED cleanup and temporary-hidden distinction all pass (4/4), preserving prior content snapshots. The roundtrip runner requires the migration artifact; no artificial DDL failure is claimed.
- UI RED: existing full-page viewer did not record opens, Mochila lacked its section and the shared card ignored a continuation slot. Preview tracking also failed its new call expectation (an unrelated missing viewer-state mock was corrected). GREEN: 47 focused hook/card/viewer/dashboard cases.
- Focus RED: refreshing with the loading/retry path unmounted the continuation trigger before dialog focus restoration. The private read hook now offers a non-destructive refresh, and its renderer accepts only the state/retry interface it uses; closing the dialog keeps the trigger mounted while updating order. Focus and existing private-section regressions are verified separately.
- Baseline captures: actual PR2 full material page has six preexisting low-control-contrast findings at both widths (five star controls and a textarea). This touched-page audit is addressed locally with approved ink/muted tokens, 44px star targets and explicit focus, without adding/removing rating features. Search-host material fixtures have empty search keys, so the preview baseline uses unfiltered /buscar and its actual Vista previa anchor, not a button or a fake search result.
- Baseline assets stay under the ignored external capture root, not the source branch. Both viewers and Mochila have before captures; final builds/audits/full checks and CI remain pending.

## Final UI inspection corrections

- The real metadata-error capture exposed an existing viewer bug: the ratings summary rendered its loading message for both loading and error, while helpfulness defaulted to zero without a material response. Added an observed failing regression, then explicit unavailable ratings/helpfulness states; independently loaded comments remain real data rather than being suppressed.
- Added a composable shared-card header slot so actual opened time sits inside the card alongside its type chip, matching the concept without copying the card. Its default icon and default Ver actions remain unchanged; the custom-slot expectation was observed RED before implementation.
- A close-time refresh failure removed the original focus target. An observed failing test now pins focus on the retry control; success focuses the refreshed continuation target, with a safe section fallback if a removed material no longer exists.
- Before these presentation/error refinements, frontend full 1379/1379, backend Jest 336/336 and Vitest 512/512 passed; final targeted seven-file regressions, lint/typechecks/builds and fresh captures follow. HTTP regression 17/17 and migration regression 6/6 passed. Backend lint initially found three unsafe test-body map calls; typed extraction fixed all three and the full lint rerun passed.

## Final functional checks

- Final frontend full suite: 1381/1381 across 160 files; focused final regressions: 67/67 across seven files, including metadata-unavailable counters and close-time refresh-error focus.
- Backend: Jest 336/336, Vitest 512/512, HTTP regression 17/17, migration regression 6/6 on disposable PostgreSQL 18.1.
- Both package lint/typecheck/build checks pass after the typed HTTP test-body correction; strict OpenSpec validation and asset verification pass. Final capture batch and final graph refresh remain pending before PR creation.

## Final capture and target proof

- 28 final state/viewport measurements: zero hard findings, zero low text contrast out of 1656 measured texts, zero low control contrast out of 62 measured controls, zero small targets and zero horizontal overflow. Six before measurements are preserved separately, including the two full-reader baseline failures.
- Baseline full reader had six low-contrast controls in each viewport and small targets; the final reader uses 44px navigation/submit actions and single asChild links instead of nested buttons. A nested-control expectation was observed RED, then all 67 focused regressions, lint, typecheck and production build passed. The full 1381-test suite passed before this final scoped target/markup correction; CI will verify the final exact head.
- Actual full-page and modal opens were each observed becoming the newest history row; Continuar reordered the real server list; Escape restored focus to the retained trigger; a real close-time read failure focused Retry, and retry restored the list without invented zeroes.
- Immutable orphan assets: pr-assets/mochila-pr3 at 50754d9c514330e2b488da3fbf33817d8a6a42e7, 36 captures/concepts plus 34 audit JSONs. Only selected final/baseline states were uploaded; transient readiness captures were excluded.
- Final Graphify update passed and verbose CodeGraph sync returned zero with an up-to-date index. CI/PR creation remains the last task.

## Review and first CI correction

- Coordinator: “On 390 the three Continuar estudiando cards stack as tall cards and push everything else far down; make them a horizontal scroll row (snap, next card peeking) or compact rows on mobile, as in concept/MovilMochila.dc.html.” Mobile now uses one keyboard-focusable, horizontal snap row with an 84% card track and the next card peeking; desktop remains three aligned cards. Geometry and refreshed 390 captures are checked live.
- First CI run 48185227257 passed five jobs but concurrent Supertest activity failed with ECONNRESET, leaving in-flight writes for the next test. This suite previously let each request own an ephemeral listener; it now listens once on an unused loopback port for the whole suite and closes through app.close(). The 23-way HTTP concurrency and physical-retention assertions remain unchanged. No production relaxation or retry was added.

## PR and exact-head CI proof

- PR #237 targets the #236 branch and remains open, mergeable and unmerged. All six jobs passed for a643495 in CI run 48187698237 after the requested horizontal mobile correction and concurrent HTTP listener fix.
- Refreshed immutable assets: 1c342b0a582a2ed7cf610edf8b3f31cbbd22bc7e; 36 PNGs and 34 audit JSONs. Final 28 measurements retain zero hard findings, 0/1656 low text contrast, 0/62 low control contrast, zero small targets and no horizontal document overflow. Mobile cards are 294px in one snap row, with the next card peeking.
- Latest focused checks are HTTP 6/6 and frontend 10/10, with lint, tsc, build, strict OpenSpec, Graphify and CodeGraph successful. The frontend package has no typecheck script; the actual type check was tsc --noEmit. Exact-head CI covers the complete final functional candidate.
- Native committed-range assessment remains medium / under_budget / review_due=false, not an executed review or approval. The final task-evidence documentation commit is rechecked separately on CI before the next slice.
