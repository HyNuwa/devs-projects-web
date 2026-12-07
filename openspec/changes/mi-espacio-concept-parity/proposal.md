## Why

The owner's goal is: "la app deberia asemejarse lo mas posible al concepto que tenia de la UI". Screens 15, 17, 18, 19, 21 and 24 need composition parity, not a color-only reskin.

## What Changes

- Recompose the account menu, public profile, settings, progress and contributions around the concept's two-column layouts, cards, tabs and illustrations.
- Give Mis aportes its own private page, retain the old submissions anchor, and add settings to the closed account-menu contract.
- Use only existing APIs. Public contribution summaries explicitly describe the loaded results rather than pretending pagination supplies totals.
- Preserve public-profile privacy, moderation semantics, existing customization and accessible contrast and controls.

## Capabilities

### New Capabilities
- `frontend/personal-space`: private settings, progress and contributions composition using existing data.

### Modified Capabilities
- `frontend/app-shell`: account-menu destinations and real-data summary.
- `reputation/public-profile`: contribution cards, filters and scoped statistics.

## Impact

Frontend only. No database migration, new backend capability, notification/privacy/session/data-management settings, plan selector, Mochila or Novedades. Keep current gem artwork; the concept badge drawings were inspected but do not supersede the approved gems. Archive only in a separate PR after merge.
