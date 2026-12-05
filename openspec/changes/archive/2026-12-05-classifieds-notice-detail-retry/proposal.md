## Why

The classified notice detail shows the same unavailable message for a missing notice and a temporary service failure. There is no retry, and a failure can stay visible after the viewer changes even when the next request succeeds.

## What Changes

- Offer an in-place retry for failed notice detail requests, while keeping the unavailable message for missing or invalid notices.
- Start with a fresh loading state when the notice or viewer changes.

## Capabilities

### Modified Capabilities

- `classifieds/discovery`: Recover a failed notice detail request.

## Impact

Frontend only. No API or schema changes.
