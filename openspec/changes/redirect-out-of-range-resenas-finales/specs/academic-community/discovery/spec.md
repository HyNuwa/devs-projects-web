## MODIFIED Requirements

### Requirement: Review discovery is filterable and shareable
The `/resenas` entrance SHALL default to the most recent reviews, support ascending and descending star order, and support URL-backed filters for materia, ciclo lectivo, principal professor, difficulty, and cursada situation.

#### Scenario: User filters reviews
- **WHEN** a user applies supported review filters or sort order
- **THEN** the result set updates and the URL can restore the same public view after reload or sharing

#### Scenario: No reviews match
- **WHEN** valid review filters return no entries
- **THEN** the interface preserves the filters, explains the empty result, and offers a way to clear or revise them

#### Scenario: Reseñas opens past the last page
- **WHEN** a `/resenas` URL requests a page beyond the last page and matching reviews exist
- **THEN** `/resenas` replaces the URL with the last valid page and shows its matching reviews instead of an empty state
- **AND** all other query parameters are preserved

### Requirement: Final discovery is filterable and shareable
The `/finales` entrance SHALL order by exact exam date descending when known and otherwise by publication date descending. It SHALL support URL-backed filters for materia, year, exam period, examiner or professor, format, and outcome, and SHALL NOT offer grade-based ordering.

#### Scenario: User filters final experiences
- **WHEN** a user applies supported final filters
- **THEN** the result set updates without fetching every materia hub client-side and the URL restores the same public view

#### Scenario: Experiences have mixed date completeness
- **WHEN** some matching experiences include an exact exam date and others do not
- **THEN** the system applies the documented date fallback deterministically and preserves stable pagination

#### Scenario: Finales opens past the last page
- **WHEN** a `/finales` URL requests a page beyond the last page and matching final experiences exist
- **THEN** `/finales` replaces the URL with the last valid page and shows its matching experiences instead of an empty state
- **AND** all other query parameters are preserved
