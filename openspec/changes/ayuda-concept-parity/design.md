## Context

The Normas, AyudaPuntos and AyudaFAQ artboards are design data. The existing design system, complete Normas content, approved product specs and executable reputation rules override outdated concept claims. References: audit screens 54–56 and merged #186, #202–203, #209–210, #215–217, #221, #223, #225, #227.

## Goals / Non-Goals

Match the composition at 1440 and 390, preserve the complete rules, and provide accurate public help. No terms/legal content, forum, tutor ratings, interested-person identities, payment tiers, social sign-in, new account-menu item or academic-approval claim.

## Decisions

- Use the shared page container, breadcrumb, PageTitle, Illustration, tokens and existing wave footer. Help-local components own the responsive hero, index and section headings; do not alter shared primitives.
- Keep cats visible on mobile in normal flow, with bounded widths; desktop checklist is 230px, trophy 190px and idea cat 170px.
- Keep Normas content verbatim except presentation; give every section a stable anchor. Index remains usable without JavaScript.
- Present all ten existing level thresholds and actual unlocks; describe highest attained level retention. Mirror backend values in a display-only table and test against the backend source to detect drift. Do not import backend runtime modules into the client.
- FAQ filters locally across questions and answers, normalizing accents/case; native details/summary preserve keyboard interaction. No network fetch means no artificial loading/error state. Empty results provide a clear reset. Related links replace the unsupported contact promise and legal link.
- Footer gains FAQ through an explicit app-shell delta. Account menu remains untouched.
- Move the level chip out of the 112px portrait column on mobile into a deliberate full-width row. Long names wrap naturally; the level-five label fits in one line at 390px with 14px text.
- Owner feedback on PR #229 supersedes the earlier credential eyebrow: remove the label and center the remaining identity block vertically alongside the avatar, without changing the rest of the header. The public-profile delta preserves the full approved composition from Mi espacio while removing only that label; archive this delta after the Mi espacio archive (#228).

## Risks / Trade-offs

Static help can drift from implementation: pin current earning values, level thresholds and unlocks with tests and cite specs. Native disclosures are intentionally simpler than a new accordion dependency. Profile chip placement changes only the credential layout, not privacy or data.

## Verification

Observe RED then GREEN for help navigation/content/search and chip layout intent. Run lint, TypeScript, frontend unit suite, build and strict OpenSpec validation. Capture before/after desktop/mobile, 390x844 viewport frames, FAQ no-results and profile empty/error/signed-out fixtures. Evaluate kero checks without the body grid and report denominators and manual checks. Assets live only on an orphan PR-assets branch. CI must be green and PR mergeable; do not merge.
