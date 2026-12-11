## ADDED Requirements

### Requirement: Retired item category stays compatible
The new aviso form SHALL omit Electrónica from its category choices. Existing Electrónica notices SHALL remain editable without changing their category.

#### Scenario: Edit an existing Electrónica notice
- **WHEN** the author edits an existing Electrónica notice
- **THEN** the current category is available and can be saved unchanged

### Requirement: Shared publication tags
Avisos of all four intents and eventos SHALL use one shared optional tag mechanism. Trim, lowercase, strip a leading number sign and replace inner whitespace with hyphens. Retain accents in the display label and fold accents in the matching key. An item SHALL accept at most five distinct tags of two to thirty letters, digits or hyphens. Reject invalid tags with Spanish voseo. The common field SHALL turn entries into removable chips and suggest existing public tags most used first in a short list. Include tags in existing publication text checks and moderation/report views.

#### Scenario: Enter equivalent labels
- **WHEN** an author enters `#Límites` and `limites`
- **THEN** one chip displays `límites` and matches both spellings

#### Scenario: Try an invalid tag
- **WHEN** the author sends an invalid or excessive tag
- **THEN** the publication is rejected with a Spanish error

## MODIFIED Requirements

### Requirement: Publish a signed aviso
A signed-in student allowed to contribute SHALL be able to create an aviso associated with their account and a facultad. One form SHALL accept exactly four intents: Vendo, Busco, Ofrezco tutoría and Busco tutor. It SHALL require the common title, description, direct contact method and confirmation of the rules, and validate the fields for the chosen intent. A thing notice SHALL carry a category, with the sale price mode and condition when selling, and can carry an optional materia. Tutor notices can identify optional catalog materias and describe availability and price; tutor offers SHALL identify modalidad. The form SHALL show a Spanish error for rejected values and explain that DevsProject does not handle transactions or conduct academic work for students.

#### Scenario: Choose a different intent
- **WHEN** the author switches from Vendo to Ofrezco tutoría
- **THEN** the form asks for tutor fields rather than sale fields, and non-applicable sale data is not stored

#### Scenario: Publish as a student
- **WHEN** an established student submits a valid notice without review signals
- **THEN** the notice is published immediately under that student's name and earns no points

#### Scenario: Skip materia on a tutor notice
- **WHEN** a student leaves materia blank on either tutoring intent
- **THEN** the notice can be published and remains discoverable in Tutorías and by tags and search, but not under a specific materia filter
