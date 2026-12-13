## ADDED Requirements

### Requirement: Explicit Materia in all-subjects search

Buscar in all-subjects mode SHALL apply an explicitly selected Materia to the materials results without promoting an exact search-text match to a Materia page.

#### Scenario: User selects a Materia in all-subjects mode
- **WHEN** a user chooses a Materia in Buscar while `scope=all` is active
- **THEN** materials results match the chosen Materia and the current search text
- **AND** the Materia filter chip, search text and all-subjects scope are retained
