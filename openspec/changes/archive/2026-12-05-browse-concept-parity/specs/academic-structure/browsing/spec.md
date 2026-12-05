## ADDED Requirements

### Requirement: Browsing step heroes
Every browsing step SHALL show the location bar and open with a hero holding an eyebrow, the two-tone title and a description. Universidades SHALL add a search that opens the material search with the typed text and the four steps universidad, facultad, carrera and materia. Cards SHALL show the universidad initials or an icon, and their action SHALL be filled when the item has published materials and outlined otherwise.

#### Scenario: Search from Universidades
- **WHEN** a visitor types «grafos» in the Universidades hero search and submits
- **THEN** they land on `/buscar?q=grafos`

#### Scenario: Universidad without materials
- **WHEN** a visitor opens Universidades and UBA has no published materials
- **THEN** the UBA card shows «Ver facultades» outlined and no «Próximamente» or status mark

### Requirement: Carrera filters and collapsed años
The carrera page SHALL offer one chip per año plus «Optativas» and «Todas», and a search by materia name, both filtering the page without changing the URL. The first two años SHALL start expanded and later años and «Optativas» collapsed, listing their materias by name and opening on demand. Choosing an año or searching SHALL show only the matching sections, expanded, and SHALL say when no materia matches.

#### Scenario: Search a materia
- **WHEN** a visitor on Ingeniería Informática searches «bases»
- **THEN** only the 2.º año section shows, expanded, with «Bases de Datos» linking to its materia page

#### Scenario: Open a later año
- **WHEN** a visitor opens 3.º año on a carrera of five años
- **THEN** its materias appear by cuatrimestre, each linking to its materia page
