## Why

Students can save and follow content in Mochila but cannot return to the materials they recently opened. The owner requested a private study-history capability, distinct from the public profile, as PR3 of the Mochila chain.

## What Changes

- Record an authenticated material open without changing public GET semantics or tracking anonymous visitors.
- Keep only the 20 most recently opened distinct materials per account, showing the latest three currently available materials with a working “Continuar” action in Mochila.
- Remove older history rows and delete the relevant rows when a material is removed/deleted or its account is deleted.
- Track successful opens in both the existing material preview and full material page; use the shared MaterialCard and private read states.
- Add reversible storage and PostgreSQL 18 regression tests, including concurrent opens and cleanup.

## Capabilities

### New Capabilities

- `study-space/recent-study`: Private bounded material-open history and the Continuar estudiando section.

### Modified Capabilities

None. Existing public material responses, viewer controls and profiles retain their contracts.

## Impact

Backend material module, one private relation/migration, a session-owned read and write API, a small shared card action slot, two viewer tracking integration points, Mochila, tests and orphan-branch screenshot evidence. No dependency, global notification system, deployment, academic-plan selector or tutor-rating feature is added. PR3 targets PR #236's branch, not main.
