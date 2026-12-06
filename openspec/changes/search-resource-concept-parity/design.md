## Context

Use the owner's Buscar, MovilBuscar, DetalleRecurso and MovilRecurso artboards as visual data. The audit's number order differs from the dispatch; follow its named screens. The public popup at `/buscar?archivo=` is DetalleRecurso; `/materiales/[id]` remains a management/detail route, not a second redesign.

## Goals / Non-Goals

**Goals:** compact cream-grid search, navy outlines, pastel type tiles, query highlights, real grouped content, a document-first rounded popup and usable 390px composition. Preserve every existing discovery behavior and all missing-data labels.

**Non-goals:** backend search changes, invented totals, related search suggestions without data, PDF viewer chrome the app cannot support, moderation guarantees, plan selection, forum, experience helpfulness, management redesign.

## Decisions

- Keep the search request/filter state machinery. Result-group buttons filter the rendered groups without issuing another resource request. The resource input, filters and sort continue to use the URL.
- Query existing review/final discovery endpoints only by matching materia IDs (bounded to two materias and two records of each kind). Label the group as related to matching materias, not as a full-text match or a global total. A failed related request is disclosed with retry and does not hide resources.
- Use the subject page's pastel type styling, shared public-author/recommendation pieces, page container, PageTitle for resolved materia context and the registered cat illustration for the contribution card. Do not add marketing statistics or generated imagery.
- Desktop material filters are one compact row inside the materials outline, ordered Materia, Tipo, Profesor/a, Ciclo and sort; selections update URL state immediately. Mobile retains the keyboard-operated full-filter sheet alongside the compact pills. Calendar year choices mirror the API's supported 1900-to-next-year range and do not imply that records exist in every year.
- Material rows put the type icon and title/chip on the left, academic context on one wrapping line, and the real heart count plus Ver on the right. Keep the spec's star aggregate and turno; omit page counts because the public material contract does not expose them.
- Matching materia cards use public subject-hub placement/count data where available and link to the real materia route. Failed optional context reads omit the extra metadata instead of inventing it. Events/Classifieds already come from grouped public search results; their tabs/cards remain conditional. There is no related-query endpoint, so También buscaron stays absent.
- Keep the existing allowlist and PDF loading/fallback unchanged. Put save/helpful/download in one compact responsive action bar, real author/context beside comments, and report/correction/management in the secondary region. Adjacent navigation is bounded to the current material result page and preserves filters in the URL; no keyboard letter shortcuts.
- The permanent iframe escape hatch is an action, not a failure state. Use a neutral question while a document is visible; assert preview failure only in the existing failed-preview state after a load failure or the viewer's explicit failure report.
- Use app secondary colors, readable text (14px on touched controls/body), visible focus and 44px controls. Keep document preview content intrinsic and the mobile community area in the same scroll container so no fixed bar occludes it.

## Risks / Trade-offs

- Related experiences are subject-related, not text-indexed: show that scope explicitly and avoid misleading totals.
- The concept's fabricated PDF and page-count toolbar cannot be copied; the real preview or honest fallback occupies the canvas.
- The shared popup also serves materia/profile entry points: optional adjacent navigation must not change those callers.

## Verification

Focused Vitest regressions before implementation; frontend lint, TypeScript, full unit suite and production build. Before/after captures at 1440x900 and 390x844 against an isolated PostgreSQL 18 instance, plus kero checks.js measurements of populated, empty, failed and signed-out surfaces. No paid APIs or repository Playwright dependency. Stop all owned servers. Record logs in ignored `.audit-logs/ui-search/`.

Capture Before from origin/main with the same isolated records/query as After. Publish separate concept/main/after images and optional comparison sheets on an orphan `pr-assets/ui-buscar` branch; link them side by side in the Spanish PR body. No screenshots or validation README belong in the application PR; all validation notes live in the PR body.

### Edge-to-edge preview sizing
The preview iframe fills the canvas without panel padding. A minmax(0,1fr) column and explicit zero minimum widths prevent the replaced iframe element from expanding its parent. Mobile uses a bounded viewport-relative height inside the shared popup scroller; desktop fills the available preview row. The failure-report action lives in a separate bordered footer, not a gap around the viewer. Verified first-party PDF object URLs open with `view=FitH` so the native viewer fits the document to its own width; download URLs and preview validation are unchanged.
