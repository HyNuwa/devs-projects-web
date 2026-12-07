## Why

The owner requested: "la app deberia asemejarse lo mas posible al concepto que tenia de la UI". Audit screens 25–30, 41 and 48 identify composition gaps in Experiences, its subject summary, publishing forms and full entries.

## What Changes

- Preserve the landing hero and error improvements from #221, separate its handwritten note from the illustration, and keep the shared 1312px container.
- Recompose the subject summary with result segments, difficulty columns, compact mobile disclosure, two-column desktop entries and accessible filter chips.
- Match publishing option cards, add the owned writing cat to tips, and put desktop publish actions inside the publication card while retaining the mobile sticky bar.
- Recompose full experiences as rounded cards with labelled data tiles, inline report/share actions and the pink writing invitation.
- Retain real API data, faculty scoping, validation, moderation, immutable published anonymity and routes. No usefulness votes, professor scores, plan selectors or fabricated followed subjects.

## Capabilities

### New Capabilities
- `academic-community/experience-presentation`: Concept parity for the existing experience routes.

### Modified Capabilities
None. Existing discovery, experiences and app-shell behavior remains binding.

## Impact

Frontend experience components, deterministic tests and OpenSpec only. Reuse existing owned illustrations; no backend, database, dependency or deployment changes. Screenshots belong on an orphan PR-assets branch, not the implementation branch.
