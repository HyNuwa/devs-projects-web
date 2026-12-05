## MODIFIED Requirements

### Requirement: Materia hub summary
The materia hub SHALL show, in its side column, the number of reseñas and of finales, the recomendación promedio, «aprobaron X de Y», the link «Ver experiencias →» to `/experiencias/<código>` and the two write actions. Below the materials it SHALL show «Cómo les fue» with the three most recent public reseñas and finales of the materia as experiencia cards. It SHALL NOT have reseñas or finales tabs.

#### Scenario: Hub of a materia with experiencias
- **WHEN** a visitor opens `/materias/<código>`
- **THEN** the hub shows the materials, the summary figures with their link and «Cómo les fue», and no reseñas or finales tab

#### Scenario: Experiencias fail to load
- **WHEN** the experiencias request of the hub fails
- **THEN** «Cómo les fue» offers a retry and the materials still show
