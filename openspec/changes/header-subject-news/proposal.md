## Why

The Novedades header panel and private page from the canvas are still missing. Students already have a truthful, owner-scoped feed of publications in followed subjects; it is currently reachable only inside Mochila.

## What Changes

- Add the canvas backpack control, a keyboard-accessible responsive panel and `/mi-espacio/novedades`.
- Reuse the authenticated derived subject-news API, with a compact preview, truthful count, bounded page navigation and links to existing material/review/final destinations.
- Explain the subject-visit baseline and privacy. Preserve shared tokens, voseo, illustrated states and 44px controls.
- Omit unsupported global notices, unread/read controls, invented awards, points, email preferences and weekly statistics. No backend, persistence or notification infrastructure changes.

## Capabilities

### New Capabilities

- `frontend/header-news`: Private header preview and full page for existing subject news.

### Modified Capabilities

None. Mochila's derived-news semantics and account-menu entries remain unchanged.

## Impact

Frontend-only additive route/components, bounded API-client page-size option, tests and visual evidence. No migrations, dependencies, public activity or visit mutations.
