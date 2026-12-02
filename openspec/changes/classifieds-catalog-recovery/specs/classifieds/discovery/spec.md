## ADDED Requirements

### Requirement: Recover unavailable filter catalogs
The faculty filter and the Tutorías subject filter SHALL distinguish loading, failure and ready states. A catalog failure SHALL offer an inline retry for that catalog without clearing active or entered filters.

#### Scenario: Retry a failed filter catalog
- **WHEN** a catalog request fails while browsing Clasificados
- **THEN** the affected field shows an error and can retry independently without clearing other input or dropping the active value for that field
