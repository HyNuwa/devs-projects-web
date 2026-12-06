# Search and resource preview — concept parity evidence

Audit slice 5a maps to row 13 DetalleRecurso, 40 MovilRecurso, 46 MovilBuscar and 53 Buscar. The resource concept is the existing `/buscar?archivo=` popup; the legacy `/materiales/[id]` management route was not redesigned.

## Captures

All app captures use local API records in an isolated PostgreSQL 18 cluster on port 5545, backend 3151 and frontend 3150. No production credentials or paid APIs were used. Before captures use the initial repository seed and `q=parcial`; comparison after captures use the same query with additional isolated test records. Populated captures use `q=algebra` to exercise matching materias and related experiences. These are test fixtures, not deployed content or client-side demo data. The concept remains visual data, not a behavioral authority.

The four `search/preview-<width>.jpg` files place the concept, before and after side by side. Reference artboards are cropped to the compared viewport height and images are uniformly resampled. `*-populated-*.jpg` retain the individual populated captures. Desktop browser viewport is 1440x900 (1425px document client width with scrollbar); phone viewport is 390x844.

## Kero checks

Production build, signed out. The exact kero `scripts/checks.js` was evaluated in the browser. The body background grid was disabled only during each measurement and restored before screenshots. Error states were induced by stopping the owned API, not by substituting API data. `preview-empty` also exercises unavailable preview and empty comments; `preview-error` exercises failed material/community requests.

| State / width | Hard faults | Text contrast | Control contrast | Small targets | Overflow |
|---|---:|---:|---:|---:|---:|
| search · 1440 | 0 | 0/141 | 0/5 | 0/45 | 0 |
| search · 390 | 0 | 0/128 | 0/1 | 2/38 | 0 |
| preview · 1440 | 0 | 0/112 | 0/1 | 0/52 | 0 |
| preview · 390 | 0 | 0/106 | 0/1 | 2/45 | 0 |
| empty · 1440 | 0 | 0/46 | 0/5 | 0/33 | 0 |
| empty · 390 | 0 | 0/39 | 0/1 | 2/27 | 0 |
| preview-empty · 1440 | 0 | 0/68 | 0/1 | 0/43 | 0 |
| preview-empty · 390 | 0 | 0/68 | 0/1 | 2/37 | 0 |
| error · 1440 | 0 | 0/46 | 0/5 | 0/36 | 0 |
| error · 390 | 0 | 0/39 | 0/1 | 2/30 | 0 |
| preview-error · 1440 | 0 | 0/24 | 0/1 | 0/41 | 0 |
| preview-error · 390 | 0 | 0/24 | 0/1 | 2/35 | 0 |

Contrast denominators are the script's measured text/control counts. Target denominators count visible interactive DOM elements; popup measurements also include the inert background page. The two small mobile targets are the unchanged global skip link and bottom-bar Inicio (34x26 and 35x44), not new popup/search actions. There are no new hard faults, horizontal scrolling or overflowing elements.

Advisories retained: shared text below the audit's 14px preference (the changed resource body uses 14px; shared buttons use 13px and the global bottom bar uses 11px), headings without balance, concept-derived spacing/nested-radius warnings, and touch-action defaults inherited from shared controls. No 10.5/11px concept text was introduced. Native PDF viewer content, hover/focus contrast and reduced-motion emulation were not measured by this static script; they are not reported as zero. Real Tab focus changed the indicator for 24/24 visited controls; recovery is checked separately in ignored logs.

## Functional verification

- Focused discovery suite: 4 files, 39 tests passed after observing RED on new group/author behavior and the missing search-parts module.
- Frontend lint: exit 0, no warnings.
- TypeScript: exit 0.
- Frontend production build: exit 0; existing workspace-root/multiple-lockfile warning. Backend build also passed for the isolated runtime.
- `openspec validate search-resource-concept-parity --strict`: valid.
- Full frontend suite with two workers: 138/139 files, 1237/1239 assertions passed; two EventForm tests timed out/cascaded under local load. EventForm is unchanged and its isolated recheck passed all 31 tests. An earlier run hit ENOSPC; another uncapped run had load-sensitive timeouts. Full logs remain under ignored `.audit-logs/ui-search/`; CI is authoritative for the complete clean-environment run.
- Live recovery: after stopping/restarting the API, Reintentar restored 3 parciales with the exact URL `/buscar?q=algebra&resourceType=PARCIAL&sort=RECENT`, without reload or filter loss.
- Graphify AST update was attempted but stopped after AST extraction because no graph existed and it expanded into a broad index; no generated graph is part of this PR.

## Boundary

No backend, dependency, storage, auth, permission or public API changes. Preview allowlisting/PDF validation and alias redirects are unchanged. Related experiences are bounded to matching materia IDs because existing experience endpoints do not implement full-text search; no global total is claimed. Archive this OpenSpec change only in a separate PR after merge.

Risk: none — presentation and additive public-data composition; existing shared palette/default preview action remain covered by unit tests.

