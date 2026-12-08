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

The owner reference supersedes the earlier 2x2 credential composition: a selected or neutral cover is separate from compact identity, bio and owner edit/share actions below it. A divider precedes one row of real Materiales, Materias and visible Insignias counters, with explicit loaded-contribution scope. The preview bar stays above the card. Avatar dimensions are 88px desktop / 64px mobile, with a small cover-edge overlap. Faculty and declared studies remain omitted.

Contribution cards share five CSS subgrid tracks within each row (chip, title, subject metadata, academic-cycle metadata and bottom action), avoiding content-dependent button vertical centering. Private type tabs have a constrained min-width, one horizontal scroll row, a visible mobile overflow cue and a keyboard-focusable scroll region.

Existing material resourceType is forwarded as optional additive metadata by the public contribution/pinned-item and private submission read models. This reuses the established materialTypeStyle and resourceTypeLabel instead of guessing type from a title or issuing per-card requests. Publication/anonymity/ownership filters remain unchanged. Private rows show only real available actions: public Ver, existing event/classified edits, rejected-item resubmission and eligible appeals; no new material-edit or cancellation capability is invented.

Before evidence comes from an isolated archive of origin/main, not a mixed worktree with only the menu swapped. The main baseline runs on its own frontend port against the same disposable fixture API.
