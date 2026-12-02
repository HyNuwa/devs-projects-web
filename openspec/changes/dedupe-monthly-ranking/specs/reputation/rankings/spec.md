## ADDED Requirements

### Requirement: One standings computation per signed-in monthly panel load

The successful signed-in monthly panel load SHALL resolve the career once and return the public top 10 and the authenticated viewer's place from the same set of standings. The public list SHALL remain available without a session and when the personalized request fails.

#### Scenario: Viewer is outside the top ten

- **WHEN** a signed-in viewer who is outside the top ten loads the monthly panel
- **THEN** one standings computation supplies the ten entries and that viewer's own place and points

#### Scenario: Viewer has an ubicación but no active plan

- **WHEN** a signed-in viewer with no active plan loads the monthly panel without selecting a career
- **THEN** the computation uses the first career of their ubicación when there is one, or the global first published career otherwise
