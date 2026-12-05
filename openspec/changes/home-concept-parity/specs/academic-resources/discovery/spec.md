## MODIFIED Requirements

### Requirement: Homepage discovery entry
The homepage SHALL prioritize an outcome-oriented promise and the primary discovery input before community or contribution content.

#### Scenario: First visit without a query
- **WHEN** a user opens the homepage
- **THEN** the primary search control and shortcuts for Parciales, Finales, Apuntes, Resúmenes and Experiencias are available before supporting community sections

## ADDED Requirements

### Requirement: Portada composition from the concept
The Portada SHALL follow the concept's order: hero, «Recursos recientes» with the community card, «Próximamente», «Experiencias de estudiantes», «Entre estudiantes», «Tutorías entre estudiantes» and the community band before the footer. Every block SHALL show only real public records from the API and SHALL either be hidden or show an empty state when there are none. The community band SHALL show only counts the API provides and SHALL NOT estimate, round up or invent a count. Tutoring cards SHALL NOT show stars, ratings or review counts.

#### Scenario: Recent resources
- **WHEN** a visitor opens the Portada and public resources exist
- **THEN** the 4 most recent appear as cards with type, title, materia, known year, professor and file type, helpful count and «Ver recurso», which opens the resource preview

#### Scenario: Classifieds filter chips
- **WHEN** a visitor selects «Vendo», «Busco», «Libros», «Tecnología» or «Otros» in «Entre estudiantes»
- **THEN** the row shows the latest public avisos with that intent or category, or says there are none, and the publish card stays

#### Scenario: Block without records
- **WHEN** there are no published experiencias or tutoría avisos
- **THEN** that section is not shown

#### Scenario: Count not available
- **WHEN** a count of the community band fails or is zero
- **THEN** the band leaves that count out, and is not shown when no count remains
