## Why

The "Insignia ganada" celebration popup over «Tu progreso» from the canvas (`InsigniaGanada.dc.html`) is still missing. Currently, newly earned insignias only animate inline inside the «Insignias» grid without a dedicated celebration dialog, cosmetic-unlock callout, next-tier hint, or direct «Destacar en mi perfil» action.

## What Changes

- Extend `GET /me/badges` `earned` entries additively with `description` (canonical catalog criterion) and `nextTier` (`{ tier, target, unit } | null` when the insignia has a higher grado).
- Add `BadgeEarnedDialog`, a keyboard-accessible responsive Radix modal over «Tu progreso» matching the Pixel Notebook tokens, voseo copy, reduced-motion rules, and 44px touch targets.
- Open `BadgeEarnedDialog` automatically when «Tu progreso» reveals unseen earned insignias (stepping through a queue when more than one is unseen) and allow clicking any earned insignia in «Ganadas» to reopen its detail modal.
- Wire «Destacar en mi perfil» directly to the existing `/users/me/profile-customization` API, surfacing real badge-unlocked cosmetics (such as `Marco Salvavidas`), guarding private insignias (`ojo-atento`), already-featured insignias, and full featured slots without inventing any data.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `reputation/badges`: Add celebration dialog for newly earned insignias in «Tu progreso», additive `description` and `nextTier` fields on earned entries, real cosmetic-unlock callout, and direct featuring on the public profile.

## Impact

Small additive API extension on `GET /me/badges` (no schema migration, no new dependencies), new `BadgeEarnedDialog` component integrated in `BadgesSection`, backend e2e + frontend unit tests, and 1440px/390px visual evidence.
