## Why

When a shared or stale `/resenas` or `/finales` URL points past the last page, the result count can be positive even though the listing renders an empty state and broken pagination (`Página 999 de 2` with `Anterior` pointing to `page=998`).

## What Changes

- Replace an out-of-range `/resenas` or `/finales` URL with the last valid page when matching entries exist, keeping every other query parameter and omitting `page` when the target is page 1.
- Keep the existing empty state when no entries match.
- Cap the internal Prisma `skip` offset in course-review and exam-experience discovery queries so huge accepted page numbers return pagination metadata instead of failing.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `academic-community/discovery`: Recover from an out-of-range page on `/resenas` and `/finales` while preserving the shared filter and sort state.

## Impact

`/resenas` and `/finales` client-side pagination, the discovery service's offset calculation for course reviews and exam experiences, and regression tests. No API contract or database changes.
