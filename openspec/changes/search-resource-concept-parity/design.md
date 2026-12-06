## Context

Use the owner's Buscar, MovilBuscar, DetalleRecurso and MovilRecurso artboards as visual data. The audit's number order differs from the dispatch; follow its named screens. The public popup at `/buscar?archivo=` is DetalleRecurso; `/materiales/[id]` remains a management/detail route, not a second redesign.

## Goals / Non-Goals

**Goals:** compact cream-grid search, navy outlines, pastel type tiles, query highlights, real grouped content, a document-first rounded popup and usable 390px composition. Preserve every existing discovery behavior and all missing-data labels.

**Non-goals:** backend search changes, invented totals, related search suggestions without data, PDF viewer chrome the app cannot support, moderation guarantees, plan selection, forum, experience helpfulness, management redesign.

## Decisions

- Keep the search request/filter state machinery. Result-group buttons filter the rendered groups without issuing another resource request. The resource input, filters and sort continue to use the URL.
- Query existing review/final discovery endpoints only by matching materia IDs (bounded to two materias and two records of each kind). Label the group as related to matching materias, not as a full-text match or a global total. A failed related request is disclosed with retry and does not hide resources.
- Use the subject page's pastel type styling and existing experience cards, page container, PageTitle for resolved materia context and the registered cat illustration for the contribution card. Do not add marketing statistics or generated imagery.
- Keep the existing allowlist and PDF loading/fallback unchanged. Put save/helpful/download in one compact responsive action bar, real author/context beside comments, and report/correction/management in the secondary region. Adjacent navigation is bounded to the current material result page and preserves filters in the URL; no keyboard letter shortcuts.
- Use app secondary colors, readable text (14px on touched controls/body), visible focus and 44px controls. Keep document preview content intrinsic and the mobile community area in the same scroll container so no fixed bar occludes it.

## Risks / Trade-offs

- Related experiences are subject-related, not text-indexed: show that scope explicitly and avoid misleading totals.
- The concept's fabricated PDF and page-count toolbar cannot be copied; the real preview or honest fallback occupies the canvas.
- The shared popup also serves materia/profile entry points: optional adjacent navigation must not change those callers.

## Verification

Focused Vitest regressions before implementation; frontend lint, TypeScript, full unit suite and production build. Before/after captures at 1440x900 and 390x844 against an isolated PostgreSQL 18 instance, plus kero checks.js measurements of populated, empty, failed and signed-out surfaces. No paid APIs or repository Playwright dependency. Stop all owned servers. Record logs in ignored `.audit-logs/ui-search/`.
