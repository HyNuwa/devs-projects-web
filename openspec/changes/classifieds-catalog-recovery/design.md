## Decisions

- Extend the faculty hook's existing retry contract with a loading/failed/ready status, and use the same lifecycle for subjects. Bind each retry to its own catalog request.
- Keep the listing form mounted and preserve active URL filter values while their controls are unavailable. Mount each select with the current URL value when its options are ready.
- Keep notice fields and existing subject selections in place while the requested catalog recovers.
