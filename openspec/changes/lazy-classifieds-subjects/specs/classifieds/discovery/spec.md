## ADDED Requirements

### Requirement: Load subjects for the tutoring filter only
The Clasificados listing SHALL request the subject catalog only when the Materia filter is shown.

#### Scenario: Enter Tutorías from another listing tab
- **WHEN** a visitor browses Todo or Compra y venta and then opens Tutorías
- **THEN** the listing does not request the subject catalog on the initial tab and loads it when the Materia filter appears
