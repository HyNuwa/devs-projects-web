## Why

The empty classifieds listing treats any query parameter as a filter. Selecting Tutorías alone shows «Quitar filtros», and following that link returns the visitor to Todo.

## What Changes

- Show «Quitar filtros» only when an unsaved empty listing has an applied notice filter.
- Clear filters and restart pagination without leaving the selected view.
- Preserve the existing empty Guardados actions.

## Capabilities

### Modified Capabilities

- `classifieds/discovery`: Empty listing actions reflect the applied filters and preserve the selected view.

## Impact

Classifieds listing UI and regression tests only. No API or database changes.
