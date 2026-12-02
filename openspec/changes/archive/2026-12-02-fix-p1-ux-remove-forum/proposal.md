## Why

The approved UX audit found that authentication loses an intended contribution, material copy suggests academic endorsement, and abandoned forum examples still look live. The owner confirmed that the forum was discontinued and must have no replacement.

## What Changes

- Keep a safe local destination through login, registration and password recovery; retain a subject when starting an upload from its hub.
- Describe shared materials without promising academic approval.
- **BREAKING**: remove `/foro` and its category pages, demo threads, orphan forum-era home components and product references to an external Lemmy forum. Old forum URLs return the normal not-found response.
- Keep Events, Classifieds, Experiences, comments, ratings and existing navigation unchanged.

## Capabilities

### New Capabilities
- `frontend/contribution-continuity`: safe authentication return and contextual material contributions with honest publication language.

### Modified Capabilities
- `frontend/app-shell`: explicitly exclude the discontinued forum from the product.

## Impact

Frontend auth forms, material upload and subject hub; optional recovery destination in the backend mail flow; removal of unused forum pages/components; current product documentation and package/API descriptions. No database migration, new dependency, navigation redesign or forum integration.
