## Why

The owner requested «la app deberia asemejarse lo mas posible al concepto que tenia de la UI». Audit screens 58–62 retain local visual differences in moderation.

## What Changes

- Color content-type icons, outline the hidden indicator in danger red, preserve the shared destructive button and coherent overdue state.
- Present anonymous review content with data tiles using only metadata already returned by the API; keep author revelation reason-gated.
- Add account avatars, blue active filters and white shared-style textareas.
- Align appeals in list/detail columns on desktop and one readable column on mobile.
- Present history actions as Spanish colored chips and expose supported date/action filters without client-side partial-data searching.

## Capabilities

### New Capabilities
- `frontend/moderation-presentation`: concept-aligned staff moderation presentation.

### Modified Capabilities
None. Existing moderation cases, scope, sanctions, appeals and privacy rules remain unchanged.

## Impact

Frontend moderation components, presentation tests and existing API response typing only. One PR, no backend, database, dependency or authorization changes. Archive separately after merge.
