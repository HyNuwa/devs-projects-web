## Why

The owner requested that “la app deberia asemejarse lo mas posible al concepto que tenia de la UI”. Audit screens 44, 45 and 49–52 identify missing composition in Eventos, not merely token differences.

## What Changes

- Recompose listing and month views around the owned campus illustration, Lista/Mes navigation, date overlays, compact mobile entries and a selected-day panel.
- Recompose the detail with a contained flyer over its blurred image, organizer card, real-data tiles and mobile-first date/actions with a sticky action area.
- Improve event option cards and native date/time controls; add the owned cat to publishing tips.
- Preserve faculty scope, filters, moderation, routes, validation, registration links and private interest identities. No invented maps, interested-user avatars, reminders or other unsupported concept features.

## Capabilities

### New Capabilities
- `events/presentation`: Responsive concept parity for existing event screens.

### Modified Capabilities
None. Existing event domain behavior remains unchanged.

## Impact

Frontend event components and their deterministic tests only, plus illustration provenance and OpenSpec. No backend, schema, dependency or deployment changes. Screenshots remain outside the repository on a PR assets branch.
