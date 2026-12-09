## Why

Mochila is a private study space, but saved materials cannot yet be organized by topic or exam. Add owner-only collections without changing public profiles or inventing content.

## What Changes

- Private named collections: create, rename, delete, paginated lists and material membership, with real available-resource counts and updated times.
- Adding an available material automatically saves it. Removing a collection preserves bookmarks and source content.
- Removing a bookmark also removes its collection memberships, only after an explicit count-aware UI confirmation when memberships exist. A server-side conflict prevents silent removal or a stale confirmation covering newly added collections.
- Responsive concept-like folder cards and an accessible editor/search within Mochila; shared confirmation in both existing bookmark surfaces.
- Reversible additive PostgreSQL 18 storage, owner constraints and deterministic HTTP/UI tests.

## Capabilities

### New Capabilities
- `study-space/private-collections`: owner-only organization and bookmark lifecycle confirmation.

### Modified Capabilities
None. The new lifecycle requirement is additive; ordinary save/unsave without collection memberships keeps its existing contract.

## Impact

Backend materials module, Prisma migration and rollback, authenticated `/me/collections` endpoints and optional confirmation on the existing saved write. Frontend Mochila and material-preview bookmark controls. No dependencies, public profile fields, notifications, tutor ratings or academic-plan selectors.

PR4 targets #237 (`HyNuwa/ui-parity-mochila-history`), not main. News remains PR5. Do not merge or archive here.
