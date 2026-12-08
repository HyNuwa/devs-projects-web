## Why

Help screens 54–56 do not match the owner's concept and frequently asked questions have no destination. The owner requested: «la app deberia asemejarse lo mas posible al concepto que tenia de la UI».

## What Changes

- Recompose Normas with its complete existing rules, cat, side index, lime summary and Sí/No panels.
- Recompose Puntos with illustrated earning rows and level cards grounded in current backend rules, including events and existing unlocks.
- Add `/ayuda/preguntas-frecuentes`, searchable grouped disclosures and related help links, reachable from the footer without changing the closed account menu.
- Correct the public profile level chip at 390px without reducing readable type.
- Reuse owner-authorized illustrations and record their consumption. Do not publish Términos or introduce unsupported product features.

## Capabilities

### New Capabilities
- `frontend/help`: public rules, points and searchable frequently asked questions.

### Modified Capabilities
- `frontend/app-shell`: add the FAQ destination to the allowed footer links; account menu unchanged.
- `reputation/public-profile`: preserve the approved credential composition without the eyebrow label, following explicit owner feedback on PR #229.

## Impact

Frontend pages, help-local composition, footer and public profile chip. No database, authentication, public API, dependency or permission changes. One PR; archive separately after merge. Current contrast tokens, gem artwork, visible focus and 44px controls remain binding.
