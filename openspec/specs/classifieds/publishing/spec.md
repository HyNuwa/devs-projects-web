## Purpose

Define how students publish and manage classified notices, how risk checks apply, and how notices and their photos leave public view.

## Requirements

### Requirement: Publish a signed aviso
A signed-in student allowed to contribute SHALL be able to create an aviso associated with their account and a facultad. One form SHALL accept exactly four intents: Vendo, Busco, Ofrezco tutoría and Busco tutor. It SHALL require the common title, description, direct contact method and confirmation of the rules, and validate the fields for the chosen intent. A thing notice SHALL carry a category, with the sale price mode and condition when selling, and can carry an optional materia. Tutor notices SHALL identify catalog materias and can describe availability and price; tutor offers SHALL identify modalidad. The form SHALL show a Spanish error for rejected values and explain that DevsProject does not handle transactions or conduct academic work for students.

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
