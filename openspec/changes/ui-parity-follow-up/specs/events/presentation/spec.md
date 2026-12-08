## ADDED Requirements

### Requirement: Faculty selection matches event fields
The event faculty selector SHALL use the source-owned field/select presentation: white surface, navy border, rounded corners, a custom chevron and visible focus. It SHALL preserve its accessible label, validation messages, selected value, keyboard behavior, and faculty-loading retry path, with a minimum 44px touch target.

#### Scenario: Choose a faculty
- **WHEN** an author chooses a faculty while creating or editing an event
- **THEN** the styled selector updates the same form value and preserves validation and submission behavior
