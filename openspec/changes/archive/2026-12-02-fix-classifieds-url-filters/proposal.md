## Why

Shared Clasificados URLs can request filtered results while the form shows «Todas», then lose the faculty and subject filters when applied again.

## What Changes

- Preserve the selected faculty and tutoring subject from the URL before and after their catalogs load.
- Restore the form's selections when navigating browser history.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `classifieds/discovery`: preserve URL-backed faculty and subject selections across catalog loading and navigation.

## Impact

Clasificados listing form and frontend regression tests. No API or data changes.
