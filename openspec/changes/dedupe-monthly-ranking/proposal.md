## Why

The signed-in monthly ranking panel requests the public top 10 and the viewer's place separately. Both endpoints load and rank the same monthly point movements, and a viewer whose ubicación supplies the default can trigger a third computation.

## What Changes

- Load the signed-in panel with one authenticated request that returns both results from the same standings.
- Preserve the anonymous path, existing API responses, career precedence, exclusions, and the public-list fallback if the authenticated request fails.

## Capabilities

### Modified Capabilities

- `reputation/rankings`: compute the signed-in monthly panel from one set of standings.

## Impact

- Ranking API and `/ranking` monthly panel. No schema or cache changes.
