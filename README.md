# Términos y privacidad — browser evidence

Both builds were run with `next start` from isolated checkouts, signed out, at `/ayuda/terminos`. Before: `main` at `5d1cc5f`, HTTP 404. After: feature branch, HTTP 200. No account data or API fixtures are needed for this page.

| Viewport | Before | After | Side by side (before left) |
| --- | --- | --- | --- |
| 1440×900 | [PNG](before-1440.png) | [PNG](after-1440.png) | [PNG](compare-1440.png) |
| 390×844 | [PNG](before-390.png) | [PNG](after-390.png) | [PNG](compare-390.png) |

Chrome checks at both sizes: no horizontal overflow; Tab reached the privacy index with a visible focus ring; Enter navigated to `#privacidad`; the index and footer links were at least 44px tall; the FAQ link opened the Terms route.
