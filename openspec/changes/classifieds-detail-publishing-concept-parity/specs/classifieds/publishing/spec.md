## ADDED Requirements

### Requirement: Publishing form in numbered sections
The publishing form SHALL group its fields in numbered sections that follow the chosen intent, offer the intent as four cards, and show a preview of the listing card as the draft changes. Editing SHALL keep the intent fixed.

#### Scenario: Switch to a tutoring intent
- **WHEN** an author chooses «Ofrezco tutoría»
- **THEN** the photo slots disappear and the materias, modality and availability sections appear, keeping the title and description already typed

### Requirement: Photo slots
The form SHALL offer five photo slots instead of a native file input, with a preview of each chosen photo, the first marked as cover, and a way to remove each one. It SHALL keep at most five photos of up to 5 MB and say so when more are chosen.

#### Scenario: Choose six photos
- **WHEN** an author chooses six photos
- **THEN** five slots fill and the form shows «Elegí hasta cinco fotos de 5 MB cada una.»

### Requirement: Availability blocks
The tutoring form SHALL compose the availability text from day and time-of-day toggles and an optional detail. A saved availability that the toggles cannot write back identically SHALL stay whole as the detail and be saved unchanged.

#### Scenario: Compose availability
- **WHEN** an author marks Lun, Mié and Tarde and writes «cerca del parcial»
- **THEN** the aviso is saved with the availability «Lun y Mié · Tarde · cerca del parcial»

#### Scenario: Edit a free-text availability
- **WHEN** an author edits an aviso whose availability is «Tardes, lunes y miércoles» and saves
- **THEN** no toggle is marked and the availability is saved as «Tardes, lunes y miércoles»
