## Why

The owner asked: «la app deberia asemejarse lo mas posible al concepto que tenia de la UI». Audit slice 6 (31, 32, 34–37) identifies legacy access cards, unillustrated states and an incomplete 404 composition.

## What Changes

- Recompose login and registration with the concept's illustrated benefits, outlined form cards, password visibility and truthful registration guidance.
- Recompose verification and password recovery states with illustrations, sentence-case titles and useful recovery actions.
- Give shared empty/error panels case-specific cats and an actionable next step, retaining caller-owned retry callbacks. Add the concept's connection notice to error feedback.
- Rebuild 404 with its map cat, working search and links to existing destinations.
- Preserve validation, API requests, messages, suspension/appeal handling, rate limits, safe redirects and subject round-trips. Keep the reduced access header and no footer. No social sign-in, fake statistics, onboarding, plan selectors or other C1–C9 conflicts.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `frontend/app-shell`: access composition, illustrated recovery/empty/error states and 404 wayfinding.

## Impact

Frontend access components, shared state panels and callers, illustration provenance and regression tests. No backend, dependency, session or storage-contract changes. One PR; archive deferred until after merge.
