## ADDED Requirements

### Requirement: Load subjects for tutoring intents only
The notice form SHALL request the subject catalog only when the Materias picker is shown.

#### Scenario: Choose a tutoring intent in a new notice
- **WHEN** an author uses Vendo or Busco and then chooses Ofrezco tutoría or Busco tutor
- **THEN** the form does not request the subject catalog for the item intents and loads it when the Materias picker appears
