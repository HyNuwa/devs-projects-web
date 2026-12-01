## MODIFIED Requirements

### Requirement: Primary menu destinations
The shell SHALL offer exactly the primary destinations that exist in the product, in this order: Inicio (`/`), Materias (`/universidades`), Experiencias (`/experiencias`) and Eventos (`/eventos`). Destinations without a working page SHALL NOT appear in the menu. The mobile bottom bar SHALL keep its own destinations and SHALL NOT gain Eventos.

#### Scenario: Visitor views the desktop header
- **WHEN** anyone views a page at the desktop breakpoint or wider
- **THEN** the header shows the DevsProject logo linking to `/`, the menu Inicio · Materias · Experiencias · Eventos, a search control, the `Subir material` action and the viewer's ubicación (see academic-structure/browsing) in place of a fixed UNJU/FI mark

#### Scenario: Experiencias leads to the landing
- **WHEN** anyone activates Experiencias in the header, the bottom bar or the footer
- **THEN** the browser opens `/experiencias`

#### Scenario: Eventos leads to the listing
- **WHEN** anyone activates Eventos in the header
- **THEN** the browser opens `/eventos`, and Eventos is marked as the current destination on every `/eventos` page

#### Scenario: Unbuilt destinations are hidden
- **WHEN** the header or bottom bar renders
- **THEN** no Clasificados link is shown, and the bottom bar shows no Eventos link
