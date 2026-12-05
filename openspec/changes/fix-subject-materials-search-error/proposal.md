## Why

A failed materials request on a materia page currently looks like a successful search without matches. Visitors cannot tell the difference or retry from the results panel.

## What Changes

- Distinguish failed materials requests from empty results and offer a retry that keeps the current materia and query.

## Capabilities

### Modified Capabilities

- `academic-resources/discovery`: Recover from a failed materia-scoped materials search.

## Impact

The materia page and its frontend tests. No API or URL changes.
