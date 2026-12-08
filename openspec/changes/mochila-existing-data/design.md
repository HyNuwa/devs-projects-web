## Context

The concept's Mochila and MovilMochila artboards are visual references, not product authority. C1–C9 remain authoritative. Mochila is private; Mi perfil remains public.

## Decisions

- Reuse AuthGuard, SpaceTabs, PageTitle, MaterialCard's shared type/icon styling, visibility helpers and existing progress, submissions and interested-event APIs. Per the coordinator's capture review, Guardados uses compact saved rows, not discovery-card geometry.
- Add GET `/materials/saved` before the dynamic material route, taking only page and limit and deriving ownership exclusively from the authenticated session. Return normal material DTOs, never bookmark owners. Stable newest-save ordering, with a maximum page size of 30.
- Exclude deleted, removed, pending-review and currently hidden materials exactly as other public material reads do. An overdue hidden material follows the existing seven-day visibility policy.
- Load dashboard sections independently. An unavailable section shows an explicit retry action, never a fabricated zero or empty-success state. Account transitions remount private dashboard state.
- Show latest three submissions by creation time; statuses mean publication state, never academic approval. Link to Mis aportes for management.
- Use the open-backpack hero at responsive sizes and the existing empty-backpack cat for empty sections. Preserve the app's contrast-safe text colors and 44px controls.
- Keep the desktop greeting top-aligned beneath the tabs; on mobile the small illustration sits beside the summary chips rather than taking a separate hero block. Saved timestamps come from the bookmark itself, never the material's upload date. The Recursos tab is the only supported category in this PR, and "Ver los N" switches from the six-item preview to the full paginated view (30 per page).

## Risks

Private read ownership and moderation visibility require backend integration tests. Navigation changes require regression tests of all existing destinations. No storage format or migration changes in this PR.

## Chain

PR1 targets main. Later changes add followed subjects, capped study history, private collections and derived news, each based on its predecessor.
