## Why

Buscar can show more materials and pages than the search actually returns. Ranking treats `%` and `_` in the search as literal characters, but the count treats them as SQL wildcards.

## What Changes

- Count the same literal material matches used to rank the results.

## Capabilities

### Modified Capabilities

- `academic-resources/discovery`: Report totals and pagination for literal material matches.

## Impact

Public materials search in the backend. No API shape, ranking, or UI changes.
