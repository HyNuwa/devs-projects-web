## ADDED Requirements

### Requirement: Literal material search totals

The public materials search SHALL treat `%` and `_` in the search term as literal characters and compute the total matches and page count using the same matching criteria as the ranked results.

#### Scenario: Materials contain literal LIKE wildcards

- **WHEN** a visitor searches for a term containing `%` or `_`
- **THEN** only materials matching the literal term are returned
- **AND** the total and number of pages reflect those matches under the active filters
