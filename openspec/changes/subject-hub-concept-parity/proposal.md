## Why

The owner's goal is that "la app deberia asemejarse lo mas posible al concepto que tenia de la UI". The UI parity audit rates the materia page (artboards Materia and MovilMateria) as low parity: no colored tiles per material type, square rows with a monospaced «ABRIR», no «Cómo les fue» and no side column. This change is slice 4b of the parity plan; the Portada (#186) and Clasificados (#202, #203) set how far to go.

## What Changes

- Recompose `/materias/<código>` as the concept: breadcrumb bar, code badge and placement eyebrow, two-tone title, description, «Escribir reseña» and «Subir material».
- Six pastel tiles, one per material type, with the count of public materials of that type; a tile filters the list through `resourceType` in the URL and a second press clears it.
- Materials as rounded cards in two columns: type pill, title, ciclo, profesor and format, «Me sirvió» of the material and «Ver». «Más útiles este cuatrimestre» and the scoped search stay above the cards.
- «Cómo les fue»: the three most recent public reseñas and finales of the materia as the shared experiencia card, with «Ver las N».
- Side column: «La materia en números» (recursos, reseñas, finales, recomendación, aprobaron, dificultad) with «Ver experiencias», «Cátedra» with the linked profesores, and the pink «¿Ya la cursaste?» card with the two write actions and the checklist cat.
- Phones follow MovilMateria: actions side by side, figures right after the header, type tiles in a scrolling row, cards in one column; nothing overflows at 390px.

Kept: the 390px overflow fix (#183), the retry with ErrorState when the materials request fails (#178), the old-code redirect (#181), the upload link carrying the materia through login (#168), the breadcrumb carrera rule.

Not in this change (audit C4, C6, C8): plan selectors or «Plan 2023»; «Me sirvió» or scores on reseñas, finales or profesores; any text that presents published materials as approved; the «Guardar materia» heart (no backend for followed materias); turno or rol of the cátedra (not in the data).

## Capabilities

### Modified Capabilities
- `academic-resources/discovery`: the materia page composition and the type tiles as a URL filter.
- `academic-community/experiences`: the materia hub summary moves into the side column and gains «Cómo les fue».

## Impact

Frontend only: `components/subjects/SubjectHub.tsx`, new parts under `components/subjects/`, and its tests. It reuses `PageTitle`, `Breadcrumb`, `page-container`, `home-ui` and the registered `gatoChecklist` illustration. No backend, API or data change: type counts come from `GET /materials` totals, experiencias from the public discovery lists.
