## Decisions

- Extend the faculty hook's existing retry contract with a loading/failed/ready status, and use the same lifecycle for subjects. Bind each retry to its own catalog request.
- Keep the listing form and selects mounted. Show a fallback for an active value missing from the catalog; visitors can choose `Todas`, and retry preserves their choice.
- Keep notice fields and existing subject selections in place while the requested catalog recovers.
