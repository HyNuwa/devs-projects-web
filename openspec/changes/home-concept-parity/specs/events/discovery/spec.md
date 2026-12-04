## MODIFIED Requirements

### Requirement: Portada block
The Portada SHALL show «Próximamente en la FI» (named after the viewer's facultad when known), with up to 3 upcoming public eventos of the viewer's facultad, or of the universidad when no facultad is known. It links to `/eventos/calendario` as «Ver calendario». When there are none, the block SHALL NOT be shown. Before the eventos it SHALL show an «Esta semana» card with the number of distinct eventos the listing's «Esta semana» filter has, linking to that filter; the card SHALL NOT be shown when that number is zero or cannot be read.

#### Scenario: FI student opens the Portada
- **WHEN** an FI student opens `/` and FI has 5 upcoming eventos
- **THEN** the block shows the next 3 and «Ver calendario»

#### Scenario: Eventos this week
- **WHEN** the listing's «Esta semana» filter has 4 fechas of 3 eventos
- **THEN** the «Esta semana» card reads «3 eventos» and links to `/eventos?when=week`
