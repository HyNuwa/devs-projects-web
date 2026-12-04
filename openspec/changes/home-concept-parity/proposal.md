## Why

The owner says the Portada "esta muy desalineada con el concepto, literalmente no se parece en nda", and the goal is that "la app deberia asemejarse lo mas posible al concepto que tenia de la UI". The UI parity audit rates the Portada (artboards Main and MovilInicio) as low parity: a pixel-art hero with a pink italic title, resources as text rows, and no classifieds, tutoring, community card or stats band. This change is slice 2 of the parity plan, on top of the shared visual base (`shared-visual-base`).

## What Changes

- Recompose `/` section by section as the concept: hero with the two-line «Tu mochila / de estudio» title, search, five shortcut chips (with Experiencias) and the blue cat illustration; «Recursos recientes» as cards with the «Experiencias que inspiran» community card; «Próximamente en la FI» with the «Esta semana» card; «Experiencias de estudiantes» cards; «Entre estudiantes» (classifieds) with filter chips and the «¿Tenés algo para publicar?» card; «Tutorías entre estudiantes» with the «¿Necesitás ayuda?» card; and the community band before the footer. Phones follow MovilInicio: resource rows, one experience, scrolling rows and the closing upload card.
- Every block reads real data from existing endpoints and hides itself or shows an empty state when there is none. The band shows only counts the API gives (public resources; published reseñas plus finales); it shows no member count.
- Remove the pixel-art hero, the old rows layout and the unused `StatsPanel` with invented numbers.
- Adopt seven concept illustrations as lossless WebP with fixed size and recorded provenance. The concept's flyers and product photos are not used as data.
- Fix `PageTitle` so a title broken onto two lines keeps the space between its parts in the accessible name.

Not in this change: anything in the audit's conflicts C1-C9 (no forum, no tutor stars, ratings or review counts, no avatars of people who marked interest, no «Me sirvió» on experiences), the saved-heart on classifieds and the header's mochila.

## Capabilities

### Modified Capabilities
- `academic-resources/discovery`: the homepage entry gains the Experiencias shortcut and the concept's section composition with real-data rules.
- `events/discovery`: the Portada block gains the «Esta semana» card.

## Impact

Frontend only: `components/home/*`, `components/events/UpcomingEventsBlock.tsx`, `components/ui/shadcn/page-title.tsx`, `app/(site)/page.tsx`, `public/assets/ilustraciones/` and its provenance record. No backend, API or data change. The owner must confirm usage rights of the illustrations before merge.
