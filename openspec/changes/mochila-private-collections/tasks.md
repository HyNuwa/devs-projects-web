## 1. Private collections

- [x] 1.1 Preserve PR3 before captures; observe failing authenticated HTTP collection CRUD contract and validate planning strictly.
- [x] 1.2 Add reversible owner-consistent storage, atomic auto-save/membership and count-aware unsave; prove isolation, concurrency, cascade and PostgreSQL 18 roundtrip.
- [x] 1.3 Build concept-like folder cards and accessible CRUD/search editor; prove real data, failure/retry, membership actions and focus.
- [x] 1.4 Integrate shared count confirmation into both bookmark surfaces; prove cancel, stale-count refresh and confirmed removal without changing ordinary saves.
- [x] 1.5 Run lint, typechecks, units, HTTP/migrations, builds and graphs; capture and measure touched screens/states at both viewports on disposable state.
- [x] 1.6 Open stacked PR4 against #237 with Spanish comparison/evidence and orphan assets; wait for all six exact-head CI checks and mergeability, without merging/archiving.

## Base and decisions

Base #237 final 9945c5c85738c943104974c68b7035c57331142d: six CI jobs green in run48188528815, MERGEABLE/CLEAN. No duplicate collections PR exists.

Owner confirmed automatic saving on add, count warning before collected unsave, collection deletion preserving bookmarks/material. Exact wording is preserved in design.md.

Testing seams authorized by the task: authenticated REST and persisted PostgreSQL invariants, UI user actions, reversible migrations and actual viewport/a11y captures.

## Observed implementation proof

- REST RED: collection create/list did not exist; GREEN: authenticated creation and bounded owner-only no-store reads. Collected unsave RED returned200 rather than409; GREEN: count-aware refusal, stale count refresh and confirmed owner-only cascade.
- Final HTTP regression:23/23 across collections6, saved6, followed subjects5 and recent history6; migration regression10/10 across collections4/history4/follows2 on disposable PostgreSQL18.1. Constraints reject cross-owner membership even when both owners saved the same material; collection deletion preserves content/bookmarks. Concurrent auto-save/unsave and eight duplicate adds remain consistent.
- UI RED: Mochila lacked Colecciones and collected-unsave confirmation; preview conflict rendered only generic error. GREEN: folder/editor CRUD/search and warnings in both bookmark surfaces, including cancel and stale-count confirmation. Focus regressions exposed a cleared return target in Mochila and missing asynchronous opener in nested preview; retained focus IDs and explicit bookmark IDs fixed both.
- Latest focused frontend49/49 across five files, plus initial lint/type checks pass. A further paging/invalidation and post-confirm-focus regression is included in the full suite now running. Full checks, captures, CI and final graph refresh remain task1.5/1.6.
- Before captures reuse the exact unchanged #237 functional UI (documentation-only9945c5c head): Mochila and preview at both widths, copied outside the repository alongside the supplied concept. No screenshot or private test credential is added to this source branch.

## Final inspection corrections

- Full frontend1393/1393 (162 files), backend Jest336/336 and Vitest512/512, both lint/typecheck/build passes. Public material and public profile responses are identical before/after collection operations; the six collection HTTP cases pass after that assertion.
- Live CRUD/search verified auto-save updating Guardados without a reload, member removal preserving bookmarks, collection deletion preserving bookmarks, cancellation retaining focus, stale2-to3 confirmation refusing deletion, explicit removal and focus fallback, both preview/Mochila warning surfaces and real transport failures/retries. First44 viewport measurements have no hard findings, 0/1891 low text contrast, 0/122 low control contrast, no small targets or horizontal overflow. Final captures follow a singular/plural copy correction and add explicit collection-empty views.
- Deterministic focus RED exposed an unmounted deletion trigger; keeping it mounted and returning focus on cancel fixed it. A wire-accurate preview regression also exposed that the saved endpoint returns only isSaved: replacing the whole viewer state cleared an existing Me sirvió flag. Merging its response preserves the independently loaded helpful flag; observed RED then GREEN without changing the endpoint or adding ratings.

## Final verification and captures

- Final50 measured state/viewports: zero hard findings, 0/2100 low-contrast texts, 0/139 low-contrast controls, zero small targets and zero horizontal overflow. Every after PNG is exactly1440x900 or390x844. Immutable assets: 5c0749a3aeac0dee57256046cb345a331bad1649 on pr-assets/mochila-pr4,56 PNGs and54 audit JSONs; no source-branch screenshots.
- Complete frontend1393/1393 across162 files passed before the final compact folder metadata and contextual empty-state actions. After those refinements, all50 focused cases, full lint, tsc and production build passed. Backend336 Jest +512 Vitest, both backend lint/type/build, HTTP23/23 (including six repeated with public-profile equality), migration10/10, strict OpenSpec and asset verification passed. Graphify and CodeGraph are current. CI will verify the entire exact published head.
- Empty states now create the first collection, focus in-place material search or focus query editing instead of using the shared discovery fallback link. Observed failing regressions pin all three actions and the correct empty-state opener on Escape. Real browser actions also prove these paths without leaving the dialog.
- Trusted Tab/Shift+Tab events traversed and wrapped within the creation dialog, with44px targets. The background browser reports document.hasFocus()=false, so no visual focus-ring measurement is claimed; declared focus styles remain in place and Kero's unmeasured categories are disclosed.
- Folder metadata uses a compact actual-date label, preserving the exact timestamp in time/title and the accessible card label. Singular/plural counts are correct.
- Only PR creation, exact-head CI and mergeability remain; do not merge or archive.

## Coordinator review correction before PR5

“(1) copy: 'Solo tú puedes ver tus colecciones' uses tuteo; the app speaks voseo, use 'Solo vos podés ver tus colecciones' and check the rest of the new strings for tú/puedes/tienes. (2) In the collection editor, 'Agregar materiales' lists materials that are already in the collection (Resumen de relaciones, Parcial 1 con grafos) with an 'Agregar' button; show them as already added (disabled 'Agregada' or hide them). Update the captures, then continue with PR5.”

- Reopened1.2/1.3/1.5: picker membership must come from the owner-scoped backend for every search result, not just the editor's current page. Copy uses the app's voseo; source code/comments stay English and the PR body stays neutral Spanish.
- Initial head2e71985 passed all six jobs in CI48203786461; that is not proof of the pending review correction.

## Review correction verified

- RED then GREEN: the new private candidate read rejects anonymous/foreign/injected-owner requests, flags seven existing members among eight results including an off-page member, and leaves public search unchanged. HTTP24/24, migration10/10 on PostgreSQL18.1; backend336 Jest and512 Vitest, both package lint/type/build passed.
- Full frontend1393/1393; focused50/50 plus16/16 after the final copy-only reuní correction. Existing members show disabled Agregada, new adds refresh membership and focus the stable heading; removal refreshes the enabled add state. New copy has no tú/puedes/tienes.
- Fresh52/52 state/viewports: zero hard findings, 0/2122 low-contrast texts, 0/149 low-contrast controls, no small targets or horizontal overflow. Includes both picker viewports, all error/empty/signed-out states and actual CRUD/cancel/stale-count flows. Assets9430ec7c9700dbebf436aa518edc3bad7ad96330,114 files, orphan branch only.
- Graphify update, CodeGraph sync, strict OpenSpec and governed asset verification pass. Final exact-head CI remains1.6; no merge or archive.

## Ready-to-merge review correction

PR238 stays based on PR237. Functional head1913fb214b674ed06ece62f141802412c4a6d84c passed all six exact-head CI jobs in run48208476894 (build, ui-e2e, migrations, lint-typecheck, unit, backend-e2e) and is MERGEABLE/CLEAN. The final documentation-only commit is checked again before continuing to PR5. Native assessment is medium/under_budget/review_due=false, not a review approval. All owned preview servers and disposable PostgreSQL are stopped; no merge or archive was performed.
