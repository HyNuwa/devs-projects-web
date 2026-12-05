## Why

The owner's goal is that "la app deberia asemejarse lo mas posible al concepto que tenia de la UI". The UI parity audit rates the Clasificados listing (artboards Clasificados, ClasificadosTutorias and MovilClasificados) as low parity: no hero with the cat, filters in a form of selects instead of tabs, chips and sort, large photo cards without an intent chip, no side panel, no tutor cards and no help bands. This change is slice 3a of the parity plan; the Portada (PR #186) set how far to go.

## What Changes

- Recompose `/clasificados` as the concept: hero with the two-line two-tone title, «Publicar algo», «Ver mis publicaciones» and the search box inside the hero, next to the classifieds illustration.
- One filter bar: the Todo / Compra y venta / Tutorías tabs, category chips (outside Tutorías) or intent chips (Tutorías), and the order the list uses («Más recientes»). The remaining filters (facultad, intención, materia, modalidad, disponibilidad, precio) stay in a filter row that is collapsed on phones until opened or a filter is active.
- Compact listing cards with an intent chip, price, category or materias, facultad and real publication time; tutor cards in Tutorías with avatar or initials, name, facultad, title, materias, price, modality, schedule and the action to open the ficha.
- Side panels: «Entre estudiantes, mejor.» on Todo and Compra y venta; «Cómo funcionan las tutorías» and the tutoring illustration on Tutorías. Help bands: «¿Necesitás ayuda para entender un tema?» and «¿No encontrás tutor para tu materia?».
- Phones follow MovilClasificados: short title, segmented tabs, search, scrolling chips, compact cards and a floating «Publicar» button.
- Adopt three more concept illustrations (gato-birrete-laptop, gato-idea, hero-tutoria) as lossless WebP with fixed size and recorded provenance.

Kept: URL-backed filters that survive catalog loading, per-catalog retry (#166), the list error with ErrorState and retry (#180), «Ver todos los avisos» without login and Guardados with login (#164), subjects loaded only in Tutorías (#174).

Not in this change (audit C2, C3): stars, ratings, review counts, «Mejor valorados», «Dejar opinión»; any contact channel on the listing; counts the API does not give; the saved heart on cards; sorting other than newest (the API has no other order).

## Capabilities

### Modified Capabilities
- `classifieds/discovery`: the listing's composition (hero search, tab and chip bar, cards, panels and bands) and the rule that chips change the URL filters.

## Impact

Frontend only: `components/classifieds/ClassifiedsListing.tsx` and new parts under `components/classifieds/`, `lib/classifieds-client.ts` (types for fields the API already returns), `public/assets/ilustraciones/` and its provenance record. No backend, API or data change.
