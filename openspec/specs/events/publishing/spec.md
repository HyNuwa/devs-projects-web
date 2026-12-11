# events/publishing Specification

## Purpose

Lets any signed-in student publish, edit and delete an evento of university life, with its fechas, place, links and flyers, under the shared publication and moderation rules.

## Requirements

### Requirement: Shared publication tags
Avisos of all four intents and eventos SHALL use one shared optional tag mechanism. Trim, lowercase, strip a leading number sign and replace inner whitespace with hyphens. Retain accents in the display label and fold accents in the matching key. An item SHALL accept at most five distinct tags of two to thirty letters, digits or hyphens. Reject invalid tags with Spanish voseo. The common field SHALL turn entries into removable chips and suggest existing public tags most used first in a short list. Include tags in existing publication text checks and moderation/report views.

#### Scenario: Enter equivalent labels
- **WHEN** an author enters `#Límites` and `limites`
- **THEN** one chip displays `límites` and matches both spellings

#### Scenario: Try an invalid tag
- **WHEN** the author sends an invalid or excessive tag
- **THEN** the publication is rejected with a Spanish error

### Requirement: What an evento holds
An evento SHALL have:
- a title of 5 to 120 characters;
- a description of 20 to 2000 characters;
- exactly one tipo: Competencia, Taller, Charla, Institucional, Centro de estudiantes, Deportes y cultura or Tutoría grupal;
- exactly one facultad;
- an audiencia: «Mi facultad» (the evento's facultad) or «Abierto a todos» in the creation form. Existing `UNIVERSITY` eventos SHALL remain valid and editable as «Toda la universidad»;
- a modalidad: Presencial, Virtual or Presencial y virtual;
- between 1 and 10 fechas.

A place (aula o espacio) SHALL be required unless the modalidad is Virtual. Optional fields:
- an online link;
- a registration link;
- an informative cupo (a whole number from 1 to 2147483647). Both the form and the API SHALL refuse a cupo outside that range with a message in Spanish;
- whether it is gratis;
- for a paid evento, a price note of at most 80 characters. A gratis evento SHALL NOT have a price note. In the form, choosing «Con costo» SHALL require the price note; an evento sent through the API as not gratis and without a note has an unspecified cost.

Every link SHALL be an `https` URL. Each fecha SHALL have a start and MAY have an end, which SHALL be after the start and at most 7 days after it. In the form, an end time earlier than the start time SHALL mean the next day, and the row SHALL say «Termina el día siguiente». When an evento is created or a fecha is added, the fecha's start SHALL be in the future and less than one year away. Times SHALL be entered and shown in the `America/Argentina/Jujuy` time zone.

#### Scenario: Valid presencial evento
- **WHEN** a student publishes a Taller at FI, presencial in «Aula 15», for one fecha next week, with no links
- **THEN** the evento is created with that fecha

#### Scenario: Presencial without a place
- **WHEN** a student publishes a presencial evento with no place
- **THEN** it is refused, naming the place field

#### Scenario: Insecure link
- **WHEN** a student enters `http://forms.example.com/x` as the registration link
- **THEN** it is refused, saying links must start with `https://`

#### Scenario: Fecha in the past
- **WHEN** a student publishes an evento whose only fecha started yesterday
- **THEN** it is refused, naming that fecha

#### Scenario: Overnight fecha
- **WHEN** a student enters a fecha on Friday from 22:00 to 02:00
- **THEN** the fecha ends on Saturday at 02:00 and the row says «Termina el día siguiente»

#### Scenario: Fecha longer than a week
- **WHEN** an evento is sent with a fecha that ends 7 days and 1 minute after it starts
- **THEN** it is refused, saying a fecha can last at most 7 days

#### Scenario: Eleven fechas
- **WHEN** a student publishes an evento with 11 fechas
- **THEN** it is refused, saying the limit is 10

#### Scenario: Cupo too large
- **WHEN** an evento is sent with a cupo of 2147483648
- **THEN** it is refused with a Spanish message giving the allowed range, and the form refuses the same value before sending

#### Scenario: Con costo without a note
- **WHEN** a student chooses «Con costo» and leaves the price note empty
- **THEN** the form marks the price note as required and does not send the evento

#### Scenario: Gratis with a price note
- **WHEN** an evento is sent through the API as gratis with the price note «$500»
- **THEN** it is refused, saying a gratis evento has no price

### Requirement: An evento is always signed
An evento SHALL never be anonymous or have a free-text organizer. The ficha SHALL link to its author's public profile. «Quién organiza» SHALL show the currently verified agrupación and its backing label, or the author's name and «Publicado por la comunidad» otherwise.

#### Scenario: Ficha of a community evento
- **WHEN** anyone opens the ficha of an evento published by @max without verified backing
- **THEN** «Quién organiza» shows Max linking to `/usuarios/max`, with «Publicado por la comunidad»

### Requirement: Flyers
An evento SHALL accept up to 3 images, each a JPG, PNG or WebP file of at most 5 MB and at most 50 megapixels. The first image SHALL be the cover. Every stored image SHALL be normalized to a 4:5 portrait WebP, cropped to fill the frame. A file that cannot be opened as an image SHALL be refused with a clear message, and nothing of that evento is stored. An evento without images SHALL show a cover made from its title and its tipo's color wherever a flyer would appear.

#### Scenario: Three flyers
- **WHEN** a student publishes an evento with three valid images
- **THEN** all three are stored as 4:5 images, and the first appears as the cover on the card and the ficha

#### Scenario: Fourth flyer
- **WHEN** a student attaches a fourth image
- **THEN** the form refuses it, saying the limit is 3

#### Scenario: Fake image
- **WHEN** a student uploads a text file renamed to `flyer.png`
- **THEN** the evento is refused with a message that the image could not be read

#### Scenario: Huge image
- **WHEN** a student uploads a 4 MB PNG of 10000 × 10000 pixels
- **THEN** it is refused, saying images can have at most 50 megapixels

#### Scenario: No flyer
- **WHEN** an evento has no images
- **THEN** its card and ficha show a cover with its title on its tipo's color

### Requirement: Publishing an evento
A signed-in account in good standing (not silenced or suspended) SHALL publish an evento from `/eventos/nuevo`. The form SHALL require confirming «Es un evento real y relacionado con la vida universitaria. No es publicidad de un negocio.» before publishing. It SHALL state that the evento is published immediately unless it needs revisión previa, that DevsProject takes no registrations and charges nothing, and that the cupo is informative. It SHALL link to `/normas`. A signed-out visitor who opens Crear evento SHALL be asked to sign in and returned to the form.

A refusal from the server SHALL be shown in plain words, without the internal field name. When the facultades cannot be loaded, the form SHALL say so and offer «Reintentar» instead of an empty selector.

#### Scenario: Established student publishes
- **WHEN** an account that meets no revisión previa condition publishes a valid evento with the confirmation checked
- **THEN** the evento is `Publicado` and appears in the listing at once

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

### Requirement: Local draft
«Guardar borrador» SHALL keep the form's contents in the browser only, so that returning to `/eventos/nuevo` on the same device offers to restore them. Publishing or signing out SHALL clear the draft. Images SHALL NOT be part of the draft.

#### Scenario: Draft restored
- **WHEN** a student saves a draft, leaves, and opens `/eventos/nuevo` again
- **THEN** the form offers to restore the saved title, description, fechas and other fields

#### Scenario: Draft cleared on logout
- **WHEN** a student with a saved draft signs out and another account signs in on the same device
- **THEN** no draft is offered

### Requirement: Automatic checks before publishing an evento
Before accepting a new evento, the system SHALL refuse it when:
- the account already created 5 eventos in the last 24 hours. The message SHALL say when it can publish again; edits do not count;
- the same account already has an evento `Publicado`, `En revisión previa` or `Oculto mientras se revisa` with the same title (compared without case, accents or extra spaces) and the same first fecha. The response SHALL identify the existing evento so the interface can link to it.

#### Scenario: Sixth evento in a day
- **WHEN** an account that created 5 eventos in the last 24 hours publishes another
- **THEN** it is refused with a message saying when it can publish again

#### Scenario: Duplicate evento
- **WHEN** a student publishes «Taller de Git» on Sat 17 Oct 17:30, and already has «taller de  git» published for that same fecha
- **THEN** it is refused, and the response points to the existing evento

### Requirement: Revisión previa for eventos
Besides the shared conditions (see moderation/publication), an evento SHALL enter `En revisión previa` when:
- its author has 2 or more eventos `Retirado`;
- its online or registration link uses a known URL shortener (such as bit.ly, tinyurl.com, cutt.ly or goo.gl).

The author SHALL be told why in plain words.

#### Scenario: Author with removed eventos
- **WHEN** an account with 2 eventos retirados publishes a valid evento
- **THEN** it is `En revisión previa`, and the confirmation says it will be visible after review because earlier eventos were removed

#### Scenario: Shortened registration link
- **WHEN** an established student publishes an evento with the registration link `https://bit.ly/abc`
- **THEN** it is `En revisión previa`, and the confirmation names the shortened link as the reason

### Requirement: Editing an evento
The author SHALL edit any field of their evento, including adding, changing and removing fechas and images, from `/eventos/[id]/editar`, with the same rules as publishing. Fechas that already passed MAY stay unchanged; whether a fecha already started SHALL be judged when the edit is saved, not when the form was opened. A fecha whose start and end are unchanged SHALL keep its identity, so a shared link to it keeps selecting it. An edit SHALL NOT put a `Publicado` evento back into revisión previa, unless the author's account meets a revisión previa condition at that moment or the edit adds a shortened link. Editing SHALL NOT change the evento's Me interesa count. Only the author SHALL edit an evento.

An edit SHALL NOT overwrite a moderation decision or a deletion that happened while the author was editing: it SHALL be refused, asking to reload, when the evento's status changed, and answered as not found when the evento was deleted.

#### Scenario: Author changes the place
- **WHEN** the author of a published evento changes the place from «Aula 15» to «Aula 8»
- **THEN** the ficha shows «Aula 8» and the evento stays `Publicado`

#### Scenario: Someone else tries to edit
- **WHEN** another account sends an edit for that evento
- **THEN** it is refused

#### Scenario: Shared fecha link after an edit
- **WHEN** someone shared the link to the 14 Nov fecha of an evento, and the author then changes its place and adds a fecha
- **THEN** the shared link still opens the ficha with 14 Nov as «Esta fecha»

#### Scenario: Fecha starts while the form is open
- **WHEN** the author opens the edit form, one fecha starts while the form is open, and the author saves without touching that fecha
- **THEN** the edit is saved and that fecha stays unchanged

#### Scenario: Moderation decides during the edit
- **WHEN** a moderator's retiro of the evento is saved while its author's edit is being saved
- **THEN** the evento ends `Retirado` with the retiro's reason, and the edit is either refused asking to reload or applied before the retiro, never on top of it

#### Scenario: Deleted during a resubmission
- **WHEN** a rejected evento is deleted while its author's resubmission is being saved
- **THEN** no caso is opened for the deleted evento

### Requirement: Deleting an evento
The author SHALL delete their evento after confirming. A deleted evento SHALL disappear from every public surface, search and the author's Mis envíos. Its casos, reportes and history entries SHALL keep referring to it. Its ficha URL SHALL answer as not found.

#### Scenario: Author deletes an evento
- **WHEN** the author deletes their evento
- **THEN** it no longer appears in the listing, the calendar or search, and its ficha answers as not found

### Requirement: Authors manage their eventos in Mis envíos
«Mis envíos» SHALL list the author's eventos that were not deleted, each with its first upcoming fecha, its publication status (and the reason when it is in revisión previa, rejected or retirado), its Me interesa count, and links to edit it and to appeal a retiro (see moderation/appeals). An evento resubmitted after a rejection SHALL show «En revisión previa» with a reason saying it was sent again and moderation reviews it again. The ficha SHALL tell the author of a rejected evento to correct it and send it again, never how to appeal.

#### Scenario: Evento waiting for review
- **WHEN** an author with an evento `En revisión previa` opens Mis envíos
- **THEN** the evento shows «En revisión previa» with the reason, and an edit link

#### Scenario: Resubmitted evento
- **WHEN** an author corrects a rejected evento and saves it
- **THEN** Mis envíos shows it «En revisión previa» with «Lo reenviaste: moderación lo revisa de nuevo antes de publicarlo.»

#### Scenario: Author opens a rejected evento
- **WHEN** the author opens the ficha of their rejected evento
- **THEN** it says to correct it and send it again, and says nothing about appealing

### Requirement: Evento casos in the moderation panel
A caso about an evento SHALL be named by the evento's title wherever casos are listed: the Casos queue, a user's moderation history and the Apelaciones tab. The caso SHALL show in Casos:
- every flyer, in order, the first marked as the cover;
- the title, tipo, facultad and audiencia;
- gratis or the price note, and the cupo;
- every fecha;
- the place;
- the links, as text, without opening them;
- the description;
- the author.

The author is shown because eventos are never anonymous. The decisions available SHALL be the same as for any caso.

#### Scenario: Moderator opens an evento caso
- **WHEN** a moderator of FI opens a caso about an FI evento
- **THEN** the caso shows the evento's cover, title, fechas, place, links and author, with the usual decision controls

#### Scenario: Casos queue row
- **WHEN** the Casos queue lists a caso about the evento «Taller de Git»
- **THEN** its row reads «Taller de Git», not «Evento»

### Requirement: Publishing on behalf of an agrupación
On creation, the responsible account or a publishing member MAY choose the backing of their verified agrupación. The server SHALL refuse unverified or unauthorized backing and SHALL NOT allow it to be changed after creation. The existing publication and revisión previa rules SHALL still apply.

#### Scenario: Member publishes for a verified organizer
- **WHEN** Max submits an evento choosing the verified Club de Programación, as an authorized member
- **THEN** the club is shown as its verified organizer and Max remains its signed author

#### Scenario: Revocation races event creation
- **WHEN** a form was opened with an eligible organizer choice and the verification or membership is withdrawn before the creation commits
- **THEN** a creation ordered after withdrawal is refused without creating an evento under that organizer
