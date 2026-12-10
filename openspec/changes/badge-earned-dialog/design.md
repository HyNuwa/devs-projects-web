## Context

«Tu progreso» (`/mi-espacio/progreso`) already evaluates and displays earned, pending, and closest insignias via `GET /me/badges` and marks unseen ones via `POST /me/badges/seen`. Public profile customization already exposes unlocked options (including `marco-salvavidas` unlocked by `salvavidas`), `eligibleBadges` (excluding private `ojo-atento`), `featuredBadges`, and `limits.featured` via `GET/PUT /users/me/profile-customization`.

The canvas concept `design/canvas/home/project/InsigniaGanada.dc.html` defines a centered modal over «Tu progreso» with:
- decorative confetti and sunburst rays around the badge gem;
- eyebrow «Nueva insignia», badge title, rarity and tier (and edition when seasonal) pills;
- criterion description;
- cosmetic-unlock callout when the badge unlocks a profile option;
- «Seguir» and «Destacar en mi perfil» actions;
- next-tier hint when a higher grado exists.

## Goals / Non-Goals

**Goals**
- Show only real data from `GET /me/badges` and `GET /users/me/profile-customization`; never invent contribution titles, counts, or unlocks.
- Preserve existing `seen` semantics: unseen badges are only marked seen once «Insignias» is in view and not filtered to «Por ganar».
- Keep `ojo-atento` private: never offer «Destacar en mi perfil» for ineligible badges, and explain why in plain voseo.
- Honor `prefers-reduced-motion: reduce`: static SVG gem, no Lottie `entrada`, no animated motion.
- Use only semantic design tokens from `app/globals.css` (0 violations in `pnpm --filter frontend verify:design-tokens`).

**Non-Goals**
- Do not add new database tables, migrations, or notification infrastructure.
- Do not invent per-material attribution text not returned by the badge evaluator.
- Do not add plan or year selectors.

## Decisions

1. **Additive `description` and `nextTier` on `GET /me/badges` `earned` items**
   `MyBadgesService.list` already queries `Badge` catalog rows and evaluates `BadgeState` (including `progress` and `nextTier`). Returning `description` and `nextTier: { tier, target, unit } | null` on each `earned` entry keeps the backend as the single source of truth instead of duplicating 19 descriptions and tier thresholds in the frontend. Both fields are optional in the frontend TypeScript type for backward compatibility.

2. **Real cosmetic-unlock detection via `profile-customization`**
   `BadgeEarnedDialog` loads `getMyProfileCustomization()` when open. Any unlocked option whose `unlockLabel === \`Insignia ${badge.name}\`` is shown in the pastel-lime unlock callout (e.g., `Marco Salvavidas` for `Salvavidas`). If customization fails to load, the celebration dialog still renders cleanly and falls back to linking to `/mi-espacio/configuracion#perfil-publico`.

3. **Safe featuring via `PUT /users/me/profile-customization`**
   Clicking «Destacar en mi perfil» appends `badge.slug` to `choices.featuredBadges` while preserving all other customization choices. When already featured, when all 3 slots are occupied, or when the badge is private (`ojo-atento`), the dialog displays the truthful state and links to `/mi-espacio/configuracion#perfil-publico` where appropriate instead of overwriting existing choices or issuing an invalid request.

4. **Single `entrada` playback and queue stepping**
   When multiple insignias are newly earned, the dialog steps through them with «Siguiente» (and shows `1 de N`). While the dialog is open for a badge, the background grid renders its static SVG so the Lottie `entrada` animation plays once inside the dialog.
