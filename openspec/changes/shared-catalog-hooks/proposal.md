## Why

Catalog hooks currently live in events and classifieds screens, coupling the classifieds notice form and listing to unrelated screen modules.

## What Changes

- Move the faculty and classifieds subject hooks into the frontend's shared lib.
- Update every consumer without changing catalog requests, options, or retry behavior.

## Capabilities

### New Capabilities

- `frontend/catalog-hooks`: Shared client-side access to faculty options and classifieds subjects.

### Modified Capabilities

None. The existing events and classifieds behavior is unchanged.

## Impact

Frontend events and classifieds imports and tests only. No API or database changes.
