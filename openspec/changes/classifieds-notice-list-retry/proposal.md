## Why

When the Clasificados notice list fails, visitors see a message with no retry. Applying the same filters does not start a fresh request.

## What Changes

- Offer a retry for the failed notice list with the same visual treatment as filter catalog errors.
- Refetch a failed list when visitors apply unchanged filters.

## Capabilities

### Modified Capabilities

- `classifieds/discovery`: Recover a failed notice list.

## Impact

Frontend only. No API or schema changes.
