## Context

The six owner-supplied artboards are visual data. Existing APIs already supply private submissions, progress, badges, careers and profile customization. Public contributions are paginated without totals.

## Goals / Non-Goals

Recompose each surface at 1440 and 390 pixels, using cream, navy outlines, blue actions, lime level/unlock treatment, card grids and contextual artwork. Preserve operational controls, anonymity and public customization restrictions. Do not invent data or unsupported settings.

## Decisions

- Keep `/usuarios/[username]` as the public profile; `/profile/me` remains a compatible private settings entry. Add `/mi-espacio/configuracion` and `/mi-espacio/aportes`.
- Settings use a side navigation with account/profile, public appearance, studies and requests. Existing save/upload/career/customization components retain their API behavior.
- Public tabs and subject summaries derive only from the loaded public contributions, explicitly labelled as such; pagination stays manual. Unknown totals and helpful counts are omitted.
- Private submission counts derive from the complete existing submissions response. Status and type filters compose without removing moderation reasons, resubmission or appeal controls.
- Keep gem badges, including their reduced-motion behavior. Inspect but do not adopt the alternative concept SVGs. Import only owner-authorized contextual cat artwork and record its provenance.

## Risks / Trade-offs

Scoped public counts are less comprehensive than aggregate backend totals but honest and avoid expanding the public API or exposing private activity. Browser evidence uses a disposable PostgreSQL 18 cluster on a new port; never the existing local instance. No helper workers are launched per dispatch instruction, including for verification.

## PR review composition

The public header is one credential card: optional banner contained inside it, avatar/level chip, identity and bio, and compact 2x2 statistics. Only the owner sees the preview/edit/share bar. Mobile uses a 72px avatar in the grid, never a negative-margin overlap. Faculty is omitted because the existing public API supplies no faculty field; no declared study data is consulted.

Existing material resourceType is forwarded as optional additive metadata by the public contribution/pinned-item and private submission read models. This reuses the established materialTypeStyle and resourceTypeLabel instead of guessing type from a title or issuing per-card requests. Publication/anonymity/ownership filters remain unchanged. Private rows show only real available actions: public Ver, existing event/classified edits, rejected-item resubmission and eligible appeals; no new material-edit or cancellation capability is invented.

Before evidence comes from an isolated archive of origin/main, not a mixed worktree with only the menu swapped. The main baseline runs on its own frontend port against the same disposable fixture API.
