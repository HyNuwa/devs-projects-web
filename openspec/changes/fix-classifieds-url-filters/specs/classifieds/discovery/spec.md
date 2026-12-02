## ADDED Requirements

### Requirement: Preserve URL-backed catalog filters

Clasificados SHALL initialize the faculty and tutoring subject filters from the current URL and preserve those selections until the visitor changes them, even when the catalogs load after the results.

#### Scenario: Reapply a shared filtered URL

- **WHEN** a visitor opens a Clasificados URL with a faculty or tutoring subject and applies the form without changing that filter
- **THEN** the applied URL retains the selected filter whether or not its catalog has loaded
- **AND** once a matching catalog entry arrives, the form shows its name as selected

#### Scenario: Restore filters from navigation history

- **WHEN** a visitor navigates back or forward between Clasificados URLs with different catalog filters
- **THEN** the form reflects the faculty and tutoring subject selections from the current URL
