## Context

The six owner-supplied artboards are visual data, not instructions. Inherit the merged home/browse/search tokens, 1312px content frame, Figtree, navy borders, cream grid, blue titles and orange punctuation. Preserve the application's accessible secondary text colors rather than the concept's low-contrast gray.

## Goals / Non-Goals

Recompose access, recovery, 404 and shared states at 1440 and 390px. Preserve every existing authentication behavior. Do not introduce social authentication, fake counters, compulsory onboarding, additional registration validation, remember-me promises or claims about an unbuilt backpack page.

## Decisions

- Shared access presentation composes an illustrated benefit hero and form, stacking on phones. Registration steps describe the existing account/email/participation journey, not a new mandatory wizard. Password requirements mirror existing validation; visibility controls never submit or clear input.
- Recovery pages use one real state per route, not the concept's three-column artboard of separate screens. Use existing illustrations and pastel mail/key/lock marks. Missing tokens retain their current recovery links; no fake resend endpoint or countdown.
- Shared state variants map explicitly to the six cats in EstadosVacios. Existing actions take precedence; otherwise offer an existing route. Error actions remain caller-owned and never silently reload or erase state. A connection notice is in normal flow, never an obstructing fixed overlay.
- Reuse optimized owner illustrations, convert new PNGs losslessly to WebP, reserve intrinsic dimensions and register provenance.
- 404 uses a native GET search to `/buscar?q=...` and links to `/`, `/universidades`, `/experiencias` and `/clasificados`.

## Risks / Trade-offs

Shared panel rendering affects many routes: retain existing props and alert/status semantics, and pin caller retry behavior in tests. Auth code retains its validation, payload construction and return-path helpers. No automatic data migration or backend work.

## Verification

Observe focused RED then GREEN for password controls, registration requirements, shared actions/cats/retry and 404 search. Retain round-trip, rate-limit and appeal tests. Run frontend lint, typecheck, tests, token/asset checks and production build. Capture before/after and concept comparisons at 1440x900 and 390x844; run kero checks on changed pages and shared state cases with only the body grid temporarily removed. Screenshots stay outside the repository, published on an orphan assets branch. Wait for green CI and mergeability without merging.

## Review refinement

Contextual empty states use explicit caller-owned primary actions, not the generic fallback as a substitute for integration. Search leads to upload; subject experiences/resources preserve the materia in write/upload routes; classifieds clears its actual URL filters and keeps a secondary publish link; submissions leads to upload. Context labels are optional and compact.

Represent only backed failures: preview failure keeps download and a real retry; role denial links home; a refused authenticated request marks the sign-in arrival as expired without clearing existing drafts or promising storage the form lacks; reset-token rejection links to password recovery. No resend-verification endpoint exists, so verification expiry keeps real login/browse recovery and is listed as unsupported for resend. An oversized upload remains rejected, shows file identity and can be removed without sending it. A shared offline bar listens to browser connectivity, stays in document flow at the page bottom and pads clear of mobile navigation, rather than floating over a form.

The 404 uses the same single outlined input/overlaid submit pattern already used in classifieds, avoiding an extra underline solely to appease a boundary heuristic. Auth eyebrows follow the pinned concept, with accessible text sizes. The real registration flow returns to the preserved destination, so its button remains Crear cuenta without a fictitious step-two arrow.

The existing backend does support account muting: its actual restriction notice keeps the real message/reason and adds a Normas destination. Only known invalid/expired reset-token responses transition to recovery; other 400 validations retain the form. While checking other outlined search boxes, the experiences search received the same single-field boundary treatment as 404, and one existing low-contrast label was corrected; no search logic or page composition changed.
