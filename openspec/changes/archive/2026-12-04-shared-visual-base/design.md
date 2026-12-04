## Context

Source: the UI parity audit ("Tokens y piezas compartidas", work slice 1) and the concept artboards. The app already shares the canvas colors, Figtree/Caveat and the header frame (1440px with 16/40/64px gutters).

## Goals / Non-Goals

Goals: one shared version of each piece the audit lists, applied where it is a drop-in replacement, and a guard so the old patterns do not come back. Non-goals: recomposing individual screens, adding illustrations, changing copy or behavior, and anything in C1-C9.

## Decisions

- **Container as a Tailwind utility (`page-container`)**, not a component: screens keep their own grid and vertical padding and only swap the width/gutter classes. It reuses the header's frame, so content and header align.
- **Footer keeps the spec's content.** The concept's Main footer shows member counts and a "Sumate" call to action; those are invented numbers and a destination we do not have, so they are left out. The handwritten phrase is decorative (`aria-hidden`), as Caveat never carries information. The blue band uses the primary token (white 5.1:1, cream 4.6:1); the concept's light-blue secondary text (`#CFE0FF`, 3.6:1) is replaced by white. Focus rings in the band are white so they stay visible.
- **Title dot is decorative.** Orange on cream is 2.8:1, so the dot is `aria-hidden` and never the only signal.
- **Pastels come with a paired text tone** (navy, or the existing red/green ink and a new orange ink), all at least 4.5:1. The concept's secondary gray is not adopted; the app keeps `#5A6178` and `#3D4459`.
- **Destructive red `#B42318`** becomes a separate `danger` role used by the destructive button; the existing pink-red `destructive` role stays for error text and states.
- **Monospace stays only for machine content** (URLs, the catalog bulk-load box). The token check rejects `font-mono` together with `uppercase` or tracked letter-spacing, which is the label signature. Labels moved to Figtree at 12px minimum.
- **Breadcrumb replaces "← Volver" only where the concept shows a breadcrumb** (new/edit event, write reseña/final).

## Risks / Trade-offs

- Wider content (1180 → 1312px) changes line lengths on desktop. Text blocks that set their own `max-w` keep it; screens are recomposed in later slices.
- Open PR #176 edits the same line region of `ExperiencesLanding.tsx`; whichever merges second resolves a one-line conflict.

## Illustrations needed later

The concept's PNGs (cats and heros) are not added here. Before use each needs AVIF/WebP conversion, fixed dimensions, and recorded provenance and rights (`frontend/pixel-notebook-interface` "Governed third-party and generated assets").
