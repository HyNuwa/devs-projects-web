## Context

The shared error card uses 128px art even in its desktop horizontal layout. Both landing pages hide hero art at narrow widths. The classifieds form bottom-aligns fields whose heights differ because catalog feedback is in normal flow.

## Goals / Non-Goals

Keep the owner's existing artwork, secondary ink colors and recovery/filter behavior. Do not recreate excluded concept features, add data or change catalog fetching.

## Decisions

- Increase server-error art responsively, retaining a smaller mobile size and untouched non-server icons. Text keeps a flexible, zero-minimum-width column.
- Reuse the home page's in-flow, noninteractive mobile artwork approach, but cap these secondary heroes at 112px high rather than the home page's large aspect-ratio block. Keep desktop compositions unchanged.
- Top-align the filter grid and reserve a 20px catalog feedback line in its catalog fields. Align actions with controls using the same label-line-plus-gap height; do not absolutely position errors or clip retry buttons. This trades a little whitespace for stable geometry during loading and recovery. Hide the floating mobile publish shortcut while filters are expanded so it cannot cover those controls.
- Use existing component tests for recovery and filter behavior plus real-browser geometry assertions for CSS layout; jsdom cannot prove pixel alignment.

## Risks / Trade-offs

- Shared server-error art also grows in narrow desktop cards → check Clasificados, subject experiences and mobile wrapping.
- Reserved feedback adds whitespace → verify both catalog states and tutoring's denser grid; retain all 44px controls and focus rings.
- Compact mobile art must not displace search excessively → measure hero height and confirm searches remain in the first viewport.

## Rollback

Revert this presentation-only commit; no migration or data recovery is needed.
