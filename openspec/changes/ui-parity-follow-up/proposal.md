## Why

The UI parity follow-up fixes five local defects without changing approved product behavior: cramped mobile navigation, empty preview metadata separators, upload-dialog focus-test timing, the event faculty selector, and moderation heading order.

## What Changes

- Keep mobile navigation labels at least 12px, targets at least 44px, and the raised upload action without overlap at 360–390px.
- Join only present material-preview metadata, including loading/error fallbacks.
- Synchronize upload focus tests with the actual open and focused dialog, preserving containment and restoration assertions.
- Style the event faculty selector with the source-owned field/select primitives, retaining native keyboard and form behavior.
- Place the moderation title and introduction immediately after its tabs, ahead of scope/filter and overdue notices, on every tab.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `frontend/app-shell`: compact, legible mobile destinations.
- `academic-resources/discovery`: separator-safe preview context.
- `events/presentation`: consistent faculty field presentation.
- `frontend/moderation-presentation`: consistent heading order.

## Impact

Frontend presentation and focused regression tests only. No API, permission, persistence, dependency, or C1–C9 product changes. Capture 1440×900 and 390×844 before/after evidence outside the application branch, run kero measurements including empty/error/signed-out states, and repeat the focus test 30 times. Archive only in a separate PR after merge.
