## Context

Slice 0 of the UI parity audit: defects only, no redesign.

## Decisions

- **Materia overflow.** The «Más útiles» `<ol>` is a grid with an implicit `auto` column. Its rows truncate long titles, but a truncated element still contributes its full text width as min-content, so the `auto` track and every ancestor grid grew to about 670px at 390px. `grid-cols-[minmax(0,1fr)]` on that list lets the track shrink; the ellipsis then works as intended. The materials list below did not overflow on its own (checked in Chromium), so it is unchanged.
- **Experiencias note.** The illustration column grows from 21rem to 26rem, the image shrinks from 21rem to 18rem and the note from 8rem to 7rem, so the note sits left of the image (concept layout) without overlap. The column is hidden below 1024px, so mobile is unchanged.
- **History labels.** The label map covers every `ModerationEventAction`, so the action filter also lists them. Revisión previa events store the policy code as their reason; only for `PRIOR_REVIEW_OPENED` and `RESUBMITTED` the code is mapped to words. Reasons written by people are shown as written.
- **Overdue badge.** The detail receives the same `overdue` flag as the list (the caso is in Vencidos). As a fallback, a hidden caso with 0 hours or less left shows «Vencido» instead of «Quedan 0 h».
- **Social buttons.** Removed rather than disabled: there is no provider sign-in in the backend, and a disabled button would still promise one. Sign-in with Google stays a product proposal (audit C9).
