## MODIFIED Requirements

### Requirement: Primary menu destinations
The shell SHALL offer exactly the primary destinations that exist in the product, in this order: Inicio (`/`), Materias (`/universidades`), Experiencias (`/experiencias`), Eventos (`/eventos`) and Clasificados (`/clasificados`). Destinations without a working page SHALL NOT appear in the menu. The mobile bottom bar SHALL show Inicio · Materias · Subir · Experiencias · Clasificados and SHALL NOT gain Eventos.

#### Scenario: Visitor views the desktop header
- **WHEN** anyone views a page at the desktop breakpoint or wider
- **THEN** the header shows the DevsProject logo linking to `/`, the menu Inicio · Materias · Experiencias · Eventos · Clasificados, a search control, the `Subir material` action and the viewer's ubicación (see academic-structure/browsing) in place of a fixed UNJU/FI mark

#### Scenario: Experiencias leads to the landing
- **WHEN** anyone activates Experiencias in the header, the bottom bar or the footer
- **THEN** the browser opens `/experiencias`

#### Scenario: Eventos leads to the listing
- **WHEN** anyone activates Eventos in the header
- **THEN** the browser opens `/eventos`, and Eventos is marked as the current destination on every `/eventos` page

#### Scenario: Clasificados leads to the listing
- **WHEN** anyone activates Clasificados from the header or bottom bar
- **THEN** the browser opens `/clasificados` and Clasificados is marked current on `/clasificados` pages

#### Scenario: Unbuilt destinations are hidden
- **WHEN** the header or bottom bar renders
- **THEN** no destination without a working page is shown, and the bottom bar shows no Eventos link
