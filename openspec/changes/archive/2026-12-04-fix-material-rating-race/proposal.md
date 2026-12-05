## Why

Concurrent ratings can leave a material showing the wrong average and count even though all ratings were saved.

## What Changes

- Commit each rating and its material's recalculated summary together.
- Verify concurrent ratings from distinct users and concurrent changes from the same user on PostgreSQL 18.

## Capabilities

### Modified Capabilities

- `academic-resources/trust`: Keep the public star-rating summary consistent with the ratings on the material.

## Impact

Backend material rating writes only. No API or schema changes, and no backfill of existing summaries.
