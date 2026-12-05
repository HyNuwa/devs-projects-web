## ADDED Requirements

### Requirement: Scoped materia suggestion lookups

Experiencias materia search SHALL query only materias. Requests for grouped discovery suggestions that do not opt into the subject scope SHALL still query every group.

#### Scenario: Search for a materia
- **WHEN** Experiencias requests suggestions for a typed search, with or without a facultad
- **THEN** discovery looks up only matching materias and returns empty materials, events and classifieds groups

#### Scenario: Unscoped discovery search
- **WHEN** a caller requests discovery suggestions without a scope
- **THEN** discovery looks up materias, materials, events and classifieds as before
