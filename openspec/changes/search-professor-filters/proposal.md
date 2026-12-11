## Why

Buscar, Reseñas and Finales populate professor dropdowns with only the first 100 catalog entries. People cannot filter by professors outside that page.

## What Changes

- Replace the professor dropdowns with searches that suggest matching catalog names.
- Keep existing URL-backed filters and each surface's apply behavior.

## Capabilities

### Modified Capabilities

- `academic-resources/discovery`: searchable professor filter in Buscar.
- `academic-community/discovery`: searchable professor filters in Reseñas and Finales.

## Impact

The public professor list accepts an optional name search; there are no schema changes.
