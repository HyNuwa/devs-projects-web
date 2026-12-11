## Purpose

Define how students publish and manage classified notices, how risk checks apply, and how notices and their photos leave public view.

## Requirements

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

### Requirement: Publish a signed aviso
A signed-in student allowed to contribute SHALL be able to create an aviso associated with their account and a facultad. One form SHALL accept exactly four intents: Vendo, Busco, Ofrezco tutoría and Busco tutor. It SHALL require the common title, description, direct contact method and confirmation of the rules, and validate the fields for the chosen intent. A thing notice SHALL carry a category, with the sale price mode and condition when selling, and can carry an optional materia. Tutor notices can identify optional catalog materias and describe availability and price; tutor offers SHALL identify modalidad. The form SHALL show a Spanish error for rejected values and explain that DevsProject does not handle transactions or conduct academic work for students.

#### Scenario: Skip materia on a tutor notice
- **WHEN** a student leaves materia blank on either tutoring intent
- **THEN** the notice can be published and remains discoverable in Tutorías and by tags and search, but not under a specific materia filter

#### Scenario: Choose a different intent
- **WHEN** the author switches from Vendo to Ofrezco tutoría
- **THEN** the form asks for tutor fields rather than sale fields, and non-applicable sale data is not stored

#### Scenario: Publish as a student
- **WHEN** an established student submits a valid notice without review signals
- **THEN** the notice is published immediately under that student's name and earns no points

### Requirement: Check risk and duplicates before publishing
The system SHALL apply shared revisión previa rules to avisos. It SHALL block a duplicate active aviso with the same author, intent and normalized title, including when another request publishes or edits concurrently. It SHALL limit new notices to five per author in a rolling 24 hours; edits do not count. Known shortened links in notice text SHALL trigger revisión previa. A blocked or invalid request SHALL leave no publication or uploaded file.

#### Scenario: Two duplicate attempts
- **WHEN** the same author concurrently creates two notices of the same intent with equivalent titles
- **THEN** at most one succeeds and the other gets an explanation

#### Scenario: Suspicious link
- **WHEN** a notice contains a link from a known URL shortener
- **THEN** the author sees why it needs revisión previa and it is not public

### Requirement: Manage availability without changing moderation history
An available aviso SHALL leave public views after 30 days without renewal, when paused or sold, or when deleted. Its author SHALL see its availability in Mis envíos and be able to edit, pause, renew and delete it, or mark a Vendo aviso sold. The author of an expired tutoring offer SHALL see an in-app prompt to confirm that it is still offered; confirmation SHALL renew it without sending email. Editing SHALL NOT implicitly renew a notice. Renewal SHALL NOT override a moderation decision or remove pending review.

#### Scenario: Expired tutor offer
- **WHEN** a tutor has not confirmed their offer within 30 days
- **THEN** it is not public and the author can confirm in Mis envíos to renew it

#### Scenario: Author renews an aviso that was retired
- **WHEN** the author requests renewal while the aviso is Retirado
- **THEN** it does not become public and its case history remains intact

### Requirement: Protect aviso photos
A thing notice MAY include up to five validated JPG, PNG or WebP photos with the first as cover. A malformed photo SHALL be rejected before publishing. Photo URLs SHALL deny public access whenever the notice is not publicly available, including pre-review, ocultamiento while not public, retiro, pause, sale, expiry, or deletion. Existing photos SHALL be retained for authorized moderation and restoration; no permanent retention duration is defined.

#### Scenario: Known photo URL after retirement
- **WHEN** a previously public aviso is retired and a visitor requests its old photo URL
- **THEN** the visitor receives no photo bytes, and authorized moderation can still inspect the photo

### Requirement: Recover the tutoring subject picker
The tutoring notice subject picker SHALL distinguish loading, failure and ready states. A subject catalog failure SHALL offer an inline retry without clearing the draft.

#### Scenario: Retry subjects while drafting a tutor notice
- **WHEN** the subject catalog fails while an author drafts a tutoring notice
- **THEN** the form shows an error by the subject picker and the author can retry and select a subject without re-entering the draft

### Requirement: Load subjects for tutoring intents only
The notice form SHALL request the subject catalog only when the Materias picker is shown.

#### Scenario: Choose a tutoring intent in a new notice
- **WHEN** an author uses Vendo or Busco and then chooses Ofrezco tutoría or Busco tutor
- **THEN** the form does not request the subject catalog for the item intents and loads it when the Materias picker appears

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
