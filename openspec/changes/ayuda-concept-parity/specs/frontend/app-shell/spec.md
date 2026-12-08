## MODIFIED Requirements

### Requirement: Minimal footer
Pages with the full shell SHALL end with the concept's footer: a blue band opened by a decorative wave, showing the DevsProject brand, a one-line description of the community, links to the primary destinations, `Subir material`, `Normas` and `Preguntas frecuentes`, and the copyright year. Text and focus indicators on the band SHALL meet WCAG AA contrast, every footer link SHALL have a 44px target, and any handwritten phrase SHALL be decorative only. The footer SHALL NOT show community counters or calls to action without a destination, and SHALL NOT link to legacy routes (Foro, Profesores, Ranking, Materiales, Finales as separate destinations).

#### Scenario: Footer content
- **WHEN** a page with the full shell renders
- **THEN** the footer links only to the brand home, Inicio, Materias, Experiencias, Eventos, Clasificados, Subir material, Normas (`/normas`) and Preguntas frecuentes (`/ayuda/preguntas-frecuentes`), shows the description and the year, and contains no Foro link

#### Scenario: Footer style
- **WHEN** a page with the full shell renders
- **THEN** the footer is a blue band with white text under a wave drawn as decoration hidden from assistive technology

#### Scenario: Access screens
- **WHEN** a visitor opens any `/auth/**` route
- **THEN** no footer is rendered

