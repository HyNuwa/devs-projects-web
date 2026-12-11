## MODIFIED Requirements

### Requirement: Publishing an evento
A signed-in account in good standing (not silenced or suspended) SHALL publish an evento from `/eventos/nuevo`. The form SHALL require confirming «Es un evento real y relacionado con la vida universitaria. No es publicidad de un negocio.» before publishing. It SHALL state that the evento is published immediately, that DevsProject takes no registrations and charges nothing, and that the cupo is informative. It SHALL link to `/normas`. A signed-out visitor who opens Crear evento SHALL be asked to sign in and returned to the form.

A refusal from the server SHALL be shown in plain words, without the internal field name. When the facultades cannot be loaded, the form SHALL say so and offer «Reintentar» instead of an empty selector.

#### Scenario: Established student publishes
- **WHEN** an established account in good standing publishes a valid evento with the confirmation checked
- **THEN** the evento is `Publicado` and appears in the listing at once without opening a revisión previa caso

#### Scenario: New event with former prior-review triggers
- **WHEN** an eligible account publishes a valid evento with an unverified email, previous retiros or a shortened link
- **THEN** the evento is `Publicado` immediately and no revisión previa caso is opened

#### Scenario: Confirmation unchecked
- **WHEN** a student tries to publish without checking the confirmation
- **THEN** the evento is not published and the confirmation is marked as required

#### Scenario: Silenced account
- **WHEN** a silenced account tries to publish an evento
- **THEN** it is refused, saying until when the account is silenced

#### Scenario: Server refusal without a field name
- **WHEN** the server refuses an evento with `dates.0.startsAt: la fecha 1 tiene que empezar en el futuro`
- **THEN** the form shows «la fecha 1 tiene que empezar en el futuro»

#### Scenario: Facultades fail to load
- **WHEN** the facultades request fails while a student opens the form
- **THEN** the form says the facultades could not be loaded and offers «Reintentar», which loads them again

### Requirement: Editing an evento
Only the author SHALL edit an evento, at `/eventos/[id]/editar`. All fields, including fechas and images, SHALL be editable under the same validation rules as publishing. Editing SHALL NOT change the Me interesa count. An edit SHALL NOT overwrite a concurrent moderation status change or deletion.

#### Scenario: Author changes the place
- **WHEN** the author of a published evento changes the place from «Aula 15» to «Aula 8»
- **THEN** the ficha shows «Aula 8» and the evento stays `Publicado`

#### Scenario: Someone else tries to edit
- **WHEN** another account sends an edit for that evento
- **THEN** it is refused

#### Scenario: Shared fecha link after an edit
- **WHEN** someone shared the link to the 14 Nov fecha of an evento, and the author then changes its place and adds a fecha
- **THEN** unchanged start and end times keep the same fecha identity and the shared link still opens the ficha with 14 Nov as «Esta fecha»

#### Scenario: Fecha starts while the form is open
- **WHEN** the author opens the edit form, one fecha starts while the form is open, and the author saves without touching that fecha
- **THEN** the edit is saved and that fecha stays unchanged; whether a fecha has started is determined when saving

#### Scenario: Moderation decides during the edit
- **WHEN** a moderator's retiro of the evento is saved while its author's edit is being saved
- **THEN** the evento ends `Retirado` with the retiro's reason, and the edit is either refused asking to reload or applied before the retiro, never on top of it

#### Scenario: Deleted during a resubmission
- **WHEN** a rejected evento is deleted while its author's resubmission is being saved
- **THEN** the edit answers as not found and no caso is opened for the deleted evento

### Requirement: Publishing on behalf of an agrupación
On creation, the responsible account or a publishing member MAY choose the backing of their verified agrupación. The server SHALL refuse unverified or unauthorized backing and SHALL NOT allow it to be changed after creation. The same immediate-publication rules for new eventos SHALL still apply.

#### Scenario: Member publishes for a verified organizer
- **WHEN** Max submits an evento choosing the verified Club de Programación, as an authorized member
- **THEN** the club is shown as its verified organizer and Max remains its signed author

#### Scenario: Revocation races event creation
- **WHEN** a form was opened with an eligible organizer choice and the verification or membership is withdrawn before the creation commits
- **THEN** a creation ordered after withdrawal is refused without creating an evento under that organizer

## ADDED Requirements

### Requirement: Prior review after an event edit
A published evento SHALL enter revisión previa on edit only when the author meets the shared account conditions, has at least two eventos retirados, or introduces a shortened link in a checked field. Editing an evento already in revisión previa SHALL leave it there. Saving a correction to a rejected evento SHALL send it back to revisión previa.

#### Scenario: Author corrects a rejected evento
- **WHEN** the author saves a valid correction to an evento rejected in revisión previa
- **THEN** it returns to revisión previa and is not published by saving the edit

## REMOVED Requirements

### Requirement: Revisión previa for eventos
**Reason**: New events no longer require prior moderation.
**Migration**: No existing event is republished. Existing prior-review cases and the edit and resubmission rules still apply.
