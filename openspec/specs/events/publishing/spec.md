# events/publishing Specification

## Purpose

Lets any signed-in student publish, edit and delete an evento of university life, with its fechas, place, links and flyers, under the shared publication and moderation rules.

## Requirements

### Requirement: What an evento holds
An evento SHALL have:
- a title of 5 to 120 characters;
- a description of 20 to 2000 characters;
- exactly one tipo: Competencia, Taller, Charla, Institucional, Centro de estudiantes, Deportes y cultura or Tutoría grupal;
- exactly one facultad;
- an audiencia: «Mi facultad» (the evento's facultad), «Toda la UNJu» or «Abierto a todos»;
- a modalidad: Presencial, Virtual or Presencial y virtual;
- between 1 and 10 fechas.

A place (aula o espacio) SHALL be required unless the modalidad is Virtual. Optional fields:
- an online link;
- a registration link;
- an informative cupo (a positive whole number);
- whether it is gratis;
- for a paid evento, a price note of at most 80 characters.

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

### Requirement: An evento is always signed
An evento SHALL be published under the account of its author, never anonymously. Its ficha SHALL show «Quién organiza» with the author's public name linking to their public profile, and the label «Publicado por la comunidad». An evento SHALL NOT have a free-text organizer name.

#### Scenario: Ficha of a community evento
- **WHEN** anyone opens the ficha of an evento published by @max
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

#### Scenario: Established student publishes
- **WHEN** an account that meets no revisión previa condition publishes a valid evento with the confirmation checked
- **THEN** the evento is `Publicado` and appears in the listing at once

#### Scenario: Confirmation unchecked
- **WHEN** a student tries to publish without checking the confirmation
- **THEN** the evento is not published and the confirmation is marked as required

#### Scenario: Silenced account
- **WHEN** a silenced account tries to publish an evento
- **THEN** it is refused, saying until when the account is silenced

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
The author SHALL edit any field of their evento, including adding, changing and removing fechas and images, from `/eventos/[id]/editar`, with the same rules as publishing. Fechas that already passed MAY stay unchanged. An edit SHALL NOT put a `Publicado` evento back into revisión previa, unless the author's account meets a revisión previa condition at that moment or the edit adds a shortened link. Editing SHALL NOT change the evento's Me interesa count. Only the author SHALL edit an evento.

#### Scenario: Author changes the place
- **WHEN** the author of a published evento changes the place from «Aula 15» to «Aula 8»
- **THEN** the ficha shows «Aula 8» and the evento stays `Publicado`

#### Scenario: Someone else tries to edit
- **WHEN** another account sends an edit for that evento
- **THEN** it is refused

### Requirement: Deleting an evento
The author SHALL delete their evento after confirming. A deleted evento SHALL disappear from every public surface, search and the author's Mis envíos. Its casos, reportes and history entries SHALL keep referring to it. Its ficha URL SHALL answer as not found.

#### Scenario: Author deletes an evento
- **WHEN** the author deletes their evento
- **THEN** it no longer appears in the listing, the calendar or search, and its ficha answers as not found

### Requirement: Authors manage their eventos in Mis envíos
«Mis envíos» SHALL list the author's eventos that were not deleted, each with its first upcoming fecha, its publication status (and the reason when it is in revisión previa, rejected or retirado), its Me interesa count, and links to edit it and to appeal a retiro (see moderation/appeals).

#### Scenario: Evento waiting for review
- **WHEN** an author with an evento `En revisión previa` opens Mis envíos
- **THEN** the evento shows «En revisión previa» with the reason, and an edit link

### Requirement: Evento casos in the moderation panel
A caso about an evento SHALL show in Casos:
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
