## Why

A failed faculty or subject request looks like an empty catalog in Clasificados. In the tutoring form it leaves a required picker with no way to recover.

## What Changes

- Show the loading, failure and ready states for the faculty and tutoring-subject filters and the tutoring subject picker.
- Retry only the failed catalog, in place, without clearing filters or the notice draft.

## Capabilities

### Modified Capabilities

- `classifieds/discovery`: Recover faculty and subject filters when their catalogs fail.
- `classifieds/publishing`: Recover the required tutoring subject picker when its catalog fails.

## Impact

Frontend only. No API, schema, or event-form behavior changes.
