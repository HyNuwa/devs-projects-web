## ADDED Requirements

### Requirement: Material discovery offers professor name suggestions

Buscar SHALL let users search the professor catalog by name rather than restrict selection to the first page. Only an applied professor ID SHALL filter materials.

#### Scenario: The professor is beyond the first page

- **WHEN** the user types a name matching a professor beyond the first catalog page
- **THEN** Buscar offers the matching professor and applies their ID on selection in the compact row or on applying the sheet
- **AND** existing query and other filters are preserved while pagination is reset
