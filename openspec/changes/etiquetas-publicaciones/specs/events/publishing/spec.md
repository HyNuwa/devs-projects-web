## ADDED Requirements

### Requirement: Shared publication tags
Avisos of all four intents and eventos SHALL use one shared optional tag mechanism. Trim, lowercase, strip a leading number sign and replace inner whitespace with hyphens. Retain accents in the display label and fold accents in the matching key. An item SHALL accept at most five distinct tags of two to thirty letters, digits or hyphens. Reject invalid tags with Spanish voseo. The common field SHALL turn entries into removable chips and suggest existing public tags most used first in a short list. Include tags in existing publication text checks and moderation/report views.

#### Scenario: Enter equivalent labels
- **WHEN** an author enters `#Límites` and `limites`
- **THEN** one chip displays `límites` and matches both spellings

#### Scenario: Try an invalid tag
- **WHEN** the author sends an invalid or excessive tag
- **THEN** the publication is rejected with a Spanish error

## MODIFIED Requirements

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
