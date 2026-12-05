## ADDED Requirements

### Requirement: Materia page composition from the concept
The materia page SHALL open with the breadcrumb bar, the code and placement of the materia, its two-tone name, «Escribir reseña» and «Subir material». It SHALL show one tile per material type with the number of public materials of that type, the materials as cards with type, title, ciclo, profesor, format and «Ver», and a side column with the figures, the cátedra and the write card. It SHALL NOT show plan selectors.

#### Scenario: Visitor opens a materia
- **WHEN** a visitor opens `/materias/<código>` at 1440px
- **THEN** the type tiles show their counts, the materials show as cards in two columns and the side column shows the figures, the cátedra and the write card

#### Scenario: Visitor opens a materia on a phone
- **WHEN** a visitor opens `/materias/<código>` at 390px wide
- **THEN** the figures follow the header, the tiles scroll in one row, the cards stack in one column and nothing overflows

### Requirement: Type tiles filter the materia list
Choosing a type tile SHALL set `resourceType` in the URL, keep the query and the carrera, and list only materials of that type. Choosing the active tile again SHALL remove the filter.

#### Scenario: Filter by parciales
- **WHEN** a visitor on `/materias/IP-01?q=recursividad` chooses «Parciales»
- **THEN** the URL becomes `/materias/IP-01?q=recursividad&resourceType=PARCIAL` and the list shows only parciales
