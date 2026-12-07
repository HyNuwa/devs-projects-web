## Context

The owner's concept artboards are the visual authority. Existing tokens, accessible secondary colors and 44px controls override inaccessible concept details. The shared container already supplies 1312px at 1440px; #221 already corrected the hero stacking and gold recommendation stars.

## Goals / Non-Goals

Recompose the existing screens without changing academic rules or data contracts. No new followed-subject feature, recommendations, academic plans, counts, usefulness votes or professor scores.

## Decisions

- Keep the mandated compact site header on mobile writing routes: `frontend/app-shell` explicitly requires it. Do not copy the concept's reduced close-only header.
- Keep overview and career/year filters on their existing API and URL state. Display the location as one textual context line and never render a synthetic “Tus materias” row.
- Present published API percentages as a segmented strip; when percentages are withheld, retain explicit counts. Difficulty columns use declared counts, including true zeroes.
- On mobile, keep result figures and outcome segments visible; disclose detailed difficulty/final metrics rather than remove their information. Filter chips open native accessible menus and preserve namespaced URL filters.
- Put publish controls inside the publication card; retain sticky placement below lg. Form validation and submit payloads are unchanged.
- Full entries use data tiles only for known facts and keep sharing/reporting under the narrative. Existing management and same-context behavior remains intact.
- Reuse `/assets/gato-escribe.png`, whose provenance is already registered. No new illustration is needed.

## Verification

Observe deterministic RED/GREEN for segment layout, publication containment, tips and filter selection; run frontend unit tests, lint, typecheck, production build and strict OpenSpec validation. Capture desktop (1440x900) and mobile (390x844) viewport and full-page comparisons, including error, empty and signed-out states, and run kero checks with only the body grid temporarily removed.

## Risks

Presentation-only changes must not weaken anonymity, thresholds, faculty scope, moderation or validation. Keep existing regression tests for those contracts. The task explicitly forbids helper workers, so verification runs directly with complete logs in ignored `.audit-logs/` instead of the repository's usual Devin worker.
