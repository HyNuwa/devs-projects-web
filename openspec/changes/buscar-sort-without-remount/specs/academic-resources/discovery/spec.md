## ADDED Requirements

### Requirement: Reordering reloads only resources

When only the sort or page of a search changes, the results experience SHALL reload the resource results and SHALL NOT refetch the grouped suggestions or the filter catalogs.

#### Scenario: User changes the sort
- **WHEN** a user changes the sort of a search
- **THEN** the system shows the loading state, requests the resources once with the new sort from the first page, keeps the query and filters, and makes no new suggestions, materias or profesores requests
