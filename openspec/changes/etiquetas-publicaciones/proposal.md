## Why

Students need to label notices and events with their own topics without requiring a catalog matter for tutoring.

## What Changes

- Share free-form tags between classifieds and events, from publishing through discovery and moderation.
- Keep the tutoring matter picker and filter, but allow tutoring notices without a matter.
- Keep additional Clasificados filters behind a disclosure and offer searchable Tutorías filters. Retire the Electrónica choice from discovery and new notices without changing existing data.
- Make event creation and platform copy institution-neutral without changing legacy event audiences.

## Capabilities

### Modified Capabilities

- `classifieds/publishing`: Optional tutoring matters and shared tags.
- `classifieds/discovery`: Tag chips, filtering and search.
- `events/publishing`: Shared tags in forms and moderation.
- `events/discovery`: Tag chips, filtering and search.

## Impact

Additive reversible PostgreSQL 18 migration, publication APIs and common discovery, moderation and frontend controls.
