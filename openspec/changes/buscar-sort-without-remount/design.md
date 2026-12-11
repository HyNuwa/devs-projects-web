## Context

`MaterialSearchPage` renders `SearchContent` with `key={rawSearch}`, so any URL change remounts it and reruns every effect: `/subjects`, `/professors`, `/discovery/suggestions` and the facultad lookup. Suggestions depend only on `q` and the facultad; filter catalogs depend on nothing in the URL.

## Decisions

- Key `SearchContent` on the query string without `sort` and `page`. A sort change resets the page, so both must be excluded for a sort change to keep the view mounted. Query, filter and facultad changes still remount, resetting the search box, draft filters and active group as today.
- Cache the last successful suggestions in a ref keyed by `q` and facultad, so the results effect reuses them on reorder and still refetches them after a failure or retry.
- Tag loaded results with the `state` they were loaded for and treat results for another state as loading, instead of setting loading inside the effect. Old results are never shown under the new sort.
