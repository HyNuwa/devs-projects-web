## Context

The results query already reads the URL, but the filter form submits live DOM values. An uncontrolled catalog select falls back to «Todas» when its URL value is not yet present.

## Decisions

- Keep the catalog selects controlled inside the form keyed by query. This restores defaults on navigation without resetting unsaved edits when a catalog loads.
- Represent the current value with a temporary option if its catalog label is unavailable. This lets the form keep submitting the ID, including before the catalog loads, and keeps «Todas» available as an explicit clearing choice.
