## Context

Visual authority: `design/canvas/home/project/NovedadesPanel.dc.html` and `Novedades.dc.html`, adapted to implemented capabilities rather than their synthetic examples. The existing private API returns public, current materials, course reviews and exam experiences created after the owner's last visit to each followed subject. Opening news must not change that baseline or consume contribution impact.

## Decisions

1. Reuse `GET /me/mochila/news`. Preserve the existing three-row default; the full page requests twelve rows (API maximum thirty). The badge is the API's total publications, never an unread count. Hide it while unavailable or zero.
2. Use one Radix Dialog for the panel: floating top-right at desktop, bottom sheet on small screens, with a labelled close control, focus containment/restoration, Escape/outside dismissal and bounded internal scrolling.
3. Add a protected, noindex page with the canvas title, publication timeline, API-backed count, pagination, return-to-Mochila link and a privacy/baseline explanation. Do not add unsupported category filters or fabricated read-state.
4. Remount private reads on account changes. Refresh the header on route changes and panel opening, and listen to the existing followed-subjects change event. Never render another account's pending or completed data after switching accounts.
5. Share publication links, type presentation and date formatting between the two new surfaces. Leave the existing Mochila section unchanged. Use shared ErrorState with default outline retry, LoadingState and illustrated EmptyState.
6. Preserve the cream grid, navy outlines, blue actions and pastel publication icons. At narrow widths the signed-in header uses the existing notebook symbol without its wordmark, making space for the new 44px control without hiding existing actions. At 1024–1279px the header uses two rows (brand/actions, then primary navigation) to prevent overlapping hit targets; the panel sits below both rows.

## Non-goals

No global notification service, polling, persistent read-state, mark-all-read action, email settings, badge/event/classified notices, new counters or backend changes. The page describes only new publications in followed subjects. Real data means API records; test fixtures are identified as synthetic evidence.

## Verification

Test-first coverage for protected mounting, stale-account/request isolation, authenticated header visibility, truthful badge, preview navigation and focus restoration, each publication destination, page-size/pagination, loading/error/retry/empty states and no visit writes. Check frontend tests, lint, typecheck and production build, then real-browser screenshots at 1440×900 and 390×844 and independent review. Any fixture-only coverage is explicitly labelled; do not imply it is live production data.
