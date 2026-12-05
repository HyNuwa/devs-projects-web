## 1. Assets

- [x] 1.1 Convert the seven concept illustrations the Portada needs to lossless WebP with fixed size and record their provenance (`assets/ilustraciones/PROVENANCE.md`); move the pixel-art hero's consuming route to the prototype that still uses it.

## 2. Sections (test-first)

- [x] 2.1 Hero: two-line title, search with suggestions, five chips and the cat illustration; `PageTitle` keeps the space in a broken title's accessible name.
- [x] 2.2 «Recursos recientes» cards and phone rows, community card, empty state and retry.
- [x] 2.3 «Próximamente» with the «Esta semana» card.
- [x] 2.4 «Experiencias de estudiantes» with the shared experiencia card.
- [x] 2.5 «Entre estudiantes» with working filter chips and the publish card.
- [x] 2.6 «Tutorías entre estudiantes» without ratings (C2) and the help card.
- [x] 2.7 Phone upload card and the community band with real counts only.
- [x] 2.8 Compose `/` in the concept order; remove the old hero, rows and `StatsPanel`.
- [x] 2.9 Fix what kero-audit flags on `/`: event tipo inks reach 4.5:1 on their tints, event card text is at least 12px, the event card is one touch target, and the search button is 44px wide.

## 3. Verify

- [x] 3.1 Lint, typecheck, unit tests, design-token and asset checks, build.
- [x] 3.2 Before/after screenshots at 1440px and 390px next to the concept, and the kero-audit summary, in the PR.
