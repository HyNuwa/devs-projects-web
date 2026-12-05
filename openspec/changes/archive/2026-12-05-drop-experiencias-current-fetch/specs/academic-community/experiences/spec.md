## ADDED Requirements

### Requirement: One subject lookup per Experiencias server render

When rendering `/experiencias/<código>` on the server, the route SHALL resolve the subject code using a single subject API request and SHALL NOT make a separate alias request.

#### Scenario: Current, renamed, and unknown codes

- **WHEN** the server renders the route for a current, renamed, or unknown subject code
- **THEN** it uses the single response to render the current subject, permanently redirect a renamed code while preserving the query, or show not found for an unknown code
