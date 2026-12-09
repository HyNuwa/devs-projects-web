## Why

Students need a private study space distinct from their public profile. Existing saved materials, event interests and contribution statuses have no consolidated home.

## What Changes

- Add `/mi-espacio/mochila`, the first Mi espacio tab and account-menu entry.
- Show the signed-in student's level, actual saved-material count, interested upcoming events and latest three submissions.
- Add an authenticated, paginated saved-material read using existing publication visibility rules.
- Reuse the owner's illustrations on desktop and mobile, including empty states.

## Capabilities

### New Capabilities
- `study-space/mochila`: Owner-only study dashboard and saved-material list.

### Modified Capabilities
- `frontend/app-shell`: Permit Mochila as the first account-menu entry.

## Impact

Frontend Mi espacio and account navigation; additive materials read endpoint. No migration, public profile change, notification system or invented data. Following, history, collections and derived news are separate chained changes.
