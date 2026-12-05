## Why

The owner's goal is that "la app deberia asemejarse lo mas posible al concepto que tenia de la UI". The UI parity audit rates the four browsing steps (artboards Universidades, Universidad, Facultad and Carrera) as low parity: no heroes or illustrations, identical two-column cards without icons or initials, no search or steps on Universidades, and a narrow two-column list of rows on the carrera page instead of cards by año with filters. This change is slice 4a of the parity plan; the Portada (#186) and Clasificados (#202, #203) set how far to go.

## What Changes

- Universidades: hero with the two-tone «Elegí tu universidad» title, the material search (to `/buscar`), the illustration and the four steps; cards with initials in three columns, the ubicación's universidad featured; a closing «¿No está la tuya?» card with «Pedí tu carrera».
- Universidad: hero with initials, two-tone name, real counts as chips and the campus illustration; facultad and escuela cards with icon, kind, counts or the empty message; a closing card that offers «Pedí tu carrera».
- Facultad: hero «Carreras de …» with the facultad's illustration; carrera cards with icon and años, materias and materiales.
- Carrera: hero with the career summary card (años, materias, créditos, materiales and «Plan oficial ↗»); año chips and a materia search that filter the page; años as panels with cuatrimestre rows of materia cards, later años collapsed with their names listed.
- Every step shows the location bar, including Universidades. A card's action is filled when it has published materials and outlined otherwise.
- Adopt two more concept illustrations (hero-universidades, hero-ingenieria) as lossless WebP with fixed size and recorded provenance.

Kept: routes, URLs, ordering, «Tu carrera», the honest empty states, «Pedí tu carrera» with the facultad chosen, and «Plan oficial ↗».

Not in this change (audit C6 and the browsing spec): plan names, «Plan 2023», «Ver planes anteriores» or plan selectors; «Avisame» or «Próximamente»; student counts, «Más consultada» or «Activa» marks; grado / pregrado filters (the catalog has no such field); cities (not in the catalog).

## Capabilities

### Modified Capabilities
- `academic-structure/browsing`: the composition of the four steps (heroes, cards, location bar) and the carrera page's año chips, search and collapsed años.

## Impact

Frontend only: `components/browse/*`, `components/home/home-ui.tsx` (two illustrations registered), `public/assets/ilustraciones/` and its provenance record. No backend, API or data change.
