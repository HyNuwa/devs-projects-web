## MODIFIED Requirements

### Requirement: Filterable and shareable result state
The results experience SHALL support filters for facultad, resource type, materia, ciclo lectivo, and professor, and SHALL encode the active query, filters, and supported sort selection in the URL. The facultad filter SHALL start at the viewer's ubicación (see academic-structure/browsing) and offer «en todas».

#### Scenario: User applies filters
- **WHEN** a user applies one or more filters
- **THEN** active filters remain visible, the result set updates, and reloading or sharing the URL restores the same state

#### Scenario: User filters on a narrow viewport
- **WHEN** a user opens filters on a mobile viewport
- **THEN** the system uses a keyboard-operable drawer or bottom sheet that preserves visible labels and focus management

#### Scenario: Search limited to a facultad
- **WHEN** a user filters by FI-UNJU
- **THEN** only resources of FI-UNJU materias are listed, and the URL keeps the facultad

#### Scenario: Buscar opens past the last page
- **WHEN** a Buscar URL requests a page beyond the last page and matching materials exist
- **THEN** Buscar replaces the URL with the last valid page and shows its matching materials instead of an empty state
- **AND** all other query parameters are preserved
