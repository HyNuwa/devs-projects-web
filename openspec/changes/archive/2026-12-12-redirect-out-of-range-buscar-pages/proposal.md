## Why

When a shared or stale Buscar URL points past the last page, the result count can be positive even though Buscar shows no matches and offers no previous page.

## What Changes

- Replace an out-of-range Buscar URL with the last valid page when matching materials exist, keeping every other query parameter.
- Keep the existing empty state when no materials match.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `academic-resources/discovery`: Recover from an out-of-range page while preserving the shared search state.

## Impact

Buscar's client-side pagination, the materials endpoint's offset calculation, and regression tests. No API contract or database changes.
