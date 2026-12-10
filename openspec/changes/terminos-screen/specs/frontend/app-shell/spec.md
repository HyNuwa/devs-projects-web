## MODIFIED Requirements

### Requirement: Minimal footer
Pages with the full shell SHALL end with the DevsProject footer, showing the brand, a one-line community description, the supported navigation links and the copyright year. Text and focus indicators SHALL meet WCAG AA contrast, every footer link SHALL have a 44px target, and any handwritten phrase SHALL be decorative only.

#### Scenario: Footer content
- **WHEN** a page with the full shell renders
- **THEN** the footer links only to the brand home, Inicio, Materias, Experiencias, Eventos, Clasificados, Subir material, Normas (`/normas`), Preguntas frecuentes (`/ayuda/preguntas-frecuentes`) and Términos y privacidad (`/ayuda/terminos`), shows the description and the year, and contains no Foro link
- **AND** the footer shows no community counters or calls to action without a destination, and has no standalone links to legacy Profesores, Ranking, Materiales or Finales routes

#### Scenario: Footer style
- **WHEN** a page with the full shell renders
- **THEN** the footer is a blue band with white text under a wave drawn as decoration hidden from assistive technology

#### Scenario: Access screens
- **WHEN** a visitor opens any `/auth/**` route
- **THEN** no footer is rendered
