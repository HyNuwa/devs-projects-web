## Why

After a student saves their first carrera cursando in «Mi carrera», the header still invites them to choose a facultad until they reload.

## What Changes

- Update the location chip after a successful career save, without a page reload.
- Preserve any facultad explicitly selected on this device.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `academic-structure/browsing`: keep the header's career-derived ubicación current after a profile save.

## Impact

Frontend profile and location store only. No API or schema changes.
