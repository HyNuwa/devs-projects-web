## Why

Buscar shows a Materia filter chip in all-subjects mode but omits the selected subject from the materials request.

## What Changes

- Honor the selected Materia in all-subjects mode, while keeping the search text and disabling automatic exact-match Materia promotion.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `academic-resources/discovery`: Honor the explicit Materia filter in all-subjects search.

## Impact

Buscar's materials request and regression tests. No API contract or database changes.
