## MODIFIED Requirements

### Requirement: Materia-scoped search
The materia page SHALL provide a search control scoped to that materia's materials, with the active query represented in the URL.

#### Scenario: User searches within a materia
- **WHEN** a user enters a query on a materia page
- **THEN** only approved public resources belonging to that materia are searched and the interface identifies the active scope

#### Scenario: Scoped query is shared
- **WHEN** another user opens the URL of a materia-scoped search
- **THEN** the same materia, resource type when present, and query are restored

#### Scenario: Materials search fails
- **WHEN** the materia's materials request fails
- **THEN** the results panel explains the failure instead of reporting no results
- **AND** the user can retry the request for the same materia and query without reloading the page

#### Scenario: Materials search succeeds without matches
- **WHEN** the materia-scoped search succeeds with no matching materials
- **THEN** the results panel reports no matches and preserves the query
