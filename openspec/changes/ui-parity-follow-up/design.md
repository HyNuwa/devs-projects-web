## Context

The shared bottom bar uses equal flex shares, allowing longer labels to exceed their columns. Preview metadata renders unconditional separators. The upload focus test tabs before proving autofocus completed. EventForm owns a native selector with duplicated field styles, while the upload destination already draws a custom chevron. ModerationHeader currently inserts filter/notices before its title.

## Decisions

- Give longer bottom-bar destinations more width, use 12px labels and explicit 44px minimum targets; retain the raised 52px upload action and visible focus.
- Build preview context from trimmed, present values in display order; preserve the cycle fallback and optional professor.
- Await the dialog's open state and close-button focus before exercising the existing focus trap and return assertions. Do not add sleeps or retries to hide failures.
- Add a source-owned native Select matching Input's semantic tokens and focus/error/disabled states, with a decorative, non-interactive chevron. Keep the event field's Controller and validation wiring unchanged.
- Move the existing title/intro block immediately after navigation in the shared moderation header. Keep every role, scope, count, and notice condition intact.

## Verification

Focused Vitest regressions precede each production edit. Browser geometry checks cover 360/390px targets and label separation. Capture main before edits and the final candidate with the same isolated PostgreSQL data and viewports. Execute lint, typecheck, unit tests, build, strict OpenSpec validation, and 30 independent focus-test runs. No paid APIs, real credentials, deployments, or merge.
