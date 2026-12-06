## Why

The owner asked that «la app deberia asemejarse lo mas posible al concepto que tenia de la UI». Audit slice 5a covers Buscar, MovilBuscar, DetalleRecurso and MovilRecurso (actual audit rows 53, 46, 13 and 40). The current oversized search hero, metadata tables and square preview do not follow that composition.

## What Changes

- Recompose search around a full-width input, grouped navigation, compact materia and material rows, highlighted query terms and a desktop supporting column that stacks on phones.
- Show related experiences only for matching materias, using existing public endpoints and cards; keep events and classifieds backed by real suggestions.
- Recompose the existing resource popup with compact actions, real author/context, rounded frame, a document canvas and a mobile community sheet. Keep the standalone management route intact.
- Preserve URL filters, faculty scope, strong materia matching, alias redirects, public download, preview fallback and retry, focus management and sign-in return paths.
- Do not copy C1–C9 conflicts, synthetic records, plan selectors or moderation approval claims.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `academic-resources/discovery`: concept composition of grouped search and resource preview.

## Impact

Frontend discovery components, focused regression tests and visual evidence. No backend, dependency, authentication or storage contract changes. Archive is deliberately deferred to a separate PR after merge.
