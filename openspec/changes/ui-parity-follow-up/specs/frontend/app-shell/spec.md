## ADDED Requirements

### Requirement: Compact mobile destinations remain legible and touchable
The mobile bottom navigation SHALL retain Inicio, Materias, Subir, Experiencias and Clasificados in that order, with labels at least 12px and every target at least 44×44px. At 360–390px the labels SHALL remain separated without horizontal overflow, preserving the raised Subir action and visible keyboard focus.

#### Scenario: Narrow mobile navigation
- **WHEN** a page with the bottom navigation is viewed at 360px or 390px
- **THEN** all five destinations are legible, independently touchable and non-overlapping, including Experiencias and Clasificados
