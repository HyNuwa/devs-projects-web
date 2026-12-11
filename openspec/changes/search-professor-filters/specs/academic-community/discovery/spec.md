## ADDED Requirements

### Requirement: Community discovery offers professor name suggestions

Reseñas and Finales SHALL let users search the professor catalog by name rather than restrict selection to the first page. Only an applied professor ID SHALL filter the listing.

#### Scenario: The professor is beyond the first page

- **WHEN** the user types a name matching a professor beyond the first catalog page
- **THEN** the listing offers the matching professor without changing the URL until the selected filter is applied
- **AND** the applied professor can be restored by ID from a shared URL
