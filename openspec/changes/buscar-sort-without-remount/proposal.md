## Why

Changing only the sort (or page) on `/buscar` remounts the whole search view, because it is keyed on the full query string. Every sort change refetches the filter catalogs (materias, profesores), the grouped suggestions and the facultad name, although only the resource order changed.

## What Changes

- Keep the search view mounted when only `sort` or `page` change, and reload only the resource results.
- Reuse the grouped suggestions already loaded for the same query and facultad.
- Show the loading state while the reordered results arrive, as before.

## Capabilities

### Modified Capabilities

- `academic-resources/discovery`: a sort or page change reloads only the resource results.

## Impact

- Frontend only: `MaterialSearchPage`. URLs, API calls and results are unchanged.
