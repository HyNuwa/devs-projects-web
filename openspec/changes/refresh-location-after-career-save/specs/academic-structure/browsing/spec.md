## ADDED Requirements

### Requirement: Refresh ubicación after a career save
The header SHALL reflect a successful save of the student's carreras without a page reload, still preferring the device choice.

#### Scenario: First carrera saved
- **WHEN** a signed-in student with no device choice saves their first carrera cursando at FI-UNJU in «Mi carrera»
- **THEN** the header changes from the invitation to choose to «UNJU · FI» without a page reload

#### Scenario: Device choice survives career changes
- **WHEN** a student who chose a different facultad on the device saves their first carrera cursando
- **THEN** the header still shows their device choice
