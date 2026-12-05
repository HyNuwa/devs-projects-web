## Why

Clasificados requests the entire subject catalog even when the Materia picker is not rendered.

## What Changes

- Load the subject catalog only for the Tutorías listing tab or a tutoring intent in the notice form.
- Preserve existing loading, selection, and retry behavior when the picker is shown.

## Capabilities

### Modified Capabilities

- `classifieds/discovery`: Skip the subject catalog on listing tabs without the Materia filter.
- `classifieds/publishing`: Skip the subject catalog for non-tutoring intents.

## Impact

- Frontend subject requests in the Clasificados listing and notice form. No API or schema changes.
