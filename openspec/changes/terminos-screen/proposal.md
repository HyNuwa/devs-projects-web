## Why

The Ayuda canvas includes Términos y privacidad, but the app has no screen or link for it. The canvas copy is marked as a draft and includes promises about functionality that does not exist.

## What Changes

- Provide a public Términos y privacidad page with a visible legal-review notice, an index, and terms and privacy sections grounded in repository copy and current behavior.
- Link to the page from the site footer and FAQ; leave registration unchanged.
- Exclude unsupported account data export and deletion, retention promises, an unspecified contact destination and the mock update date.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `frontend/help`: add public Términos y privacidad and support it as a related FAQ destination.
- `frontend/app-shell`: add Términos y privacidad to the minimal footer.

## Impact

Frontend-only. No account, consent, backend, data, or dependency changes. The draft copy needs Facundo's review before merge.
