## Context

The six approved artboards are EventosListado, EventoDetalle, EventosMes, CrearEvento, MovilEventos and MovilEvento. Existing semantic colors and the common shell remain binding. The campus and tips illustrations already have WebP derivatives and owner provenance.

## Goals / Non-Goals

Goals: reproduce the visual hierarchy, widths, flyer treatment, responsive density and action ordering while preserving the current domain and routes.

Non-goals: new event APIs, interest identity disclosure, coordinate inference, reminders, registration handling or calendar export.

## Decisions

- Reuse the existing campus and cat assets; retain readable secondary colors and at least 44px controls.
- Group returned entries using their Jujuy dates, without dropping or reordering entries or changing pagination.
- Date badges and heart links lead to the selected ficha and its existing interest controls. The listing response does not expose the viewer's mark, so the listing must not pretend to know it or introduce per-card requests.
- A keyboard-accessible day selection controls the side panel, while existing ficha links and the busy-day dialog remain usable. Selection is scoped to the loaded month.
- Use a clean location tile and the existing external map search: the data model contains a place name, not coordinates.
- Keep one instance of ficha actions so counts, refusals and pending state cannot diverge between mobile and desktop.
- Enhance native date/time inputs with labeled picker triggers and a human-readable selected date. Unsupported showPicker falls back to focusing the native input; IDs, validation and date semantics stay unchanged.

## Risks / Trade-offs

The shared event form also renders editing; existing edit and validation tests must remain green. A compact calendar uses day selection on mobile instead of unreadably small colored title chips. No interested-person avatars are rendered anywhere.

## Verification

### Review correction

Use three balanced real-data tiles and a dedicated sidebar location block. Date and time are separate lines, with no punctuation-only leading separator. Native date/time inputs remain the sole keyboard controls beneath a readable select-like presentation; keyboard editing or a refused/unsupported picker reveals the native input.

Mobile fixed actions need a reserved viewport area, not just document bottom padding. Add an opt-in event dock whose scoped CSS constrains the existing shell containing the header, main and footer to a protected dynamic-viewport scrollport. No shared shell markup changes are needed; only a mounted event dock at its mobile breakpoint activates these rules. Other routes retain their existing layout. The dock reserves the BottomBar's raised upload target as well as its row and safe area. Verify other-route geometry and actual 390x844 top/middle/bottom viewports.

Client navigation resets document scrolling, not this opt-in scrollport. A stable dock mount ref resets the event route's scroll and honors the existing `#event-actions` interest link. It must not reset scrolling when interest state changes. Cover both rules with component regressions and a real-browser list-to-detail transition.

Existing React/Vitest component seams cover listing requests, month navigation, interest, following, publishing and editing. Add deterministic tests before each behavioral addition; run frontend lint, typecheck, unit suite and production build. Use an isolated PostgreSQL 18 cluster and unused app ports for real-data before/after screenshots and kero-audit at 1440x900 and 390x844, including empty/error/signed-out states. Keep the change open until CI is green and the PR is mergeable; never merge it.
