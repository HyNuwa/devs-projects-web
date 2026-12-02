## Decisions

- Extend the faculty hook's existing retry contract with a loading/failed/ready status, and use the same lifecycle for subjects. Bind each retry to its own catalog request.
- Keep the listing form mounted. An active catalog filter remains selectable as the current value or `Todas` while the catalog is unavailable, and retry preserves the user's choice.
- Keep notice fields and existing subject selections in place while the requested catalog recovers.
