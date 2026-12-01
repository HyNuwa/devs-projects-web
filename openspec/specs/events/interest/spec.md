# events/interest Specification

## Purpose

Lets students mark the eventos they are interested in, shown as a public count that never says who, and save eventos privately for later.

## Requirements

### Requirement: Me interesa
A signed-in account SHALL mark and unmark Me interesa on a public evento. An account SHALL count at most once per evento. The evento SHALL show the number of accounts that marked it, and no surface or response SHALL reveal who marked it, including to the author and to moderators. The author SHALL NOT mark their own evento. The count SHALL apply to the whole evento, not to one fecha. Marking an evento whose fechas all passed SHALL be refused. A silenced or suspended account SHALL NOT mark or unmark Me interesa; the server SHALL refuse it with the same explanation as «Me sirvió», and the ficha SHALL show that explanation. Guardar stays available to it.

#### Scenario: Student marks an evento
- **WHEN** a signed-in student activates Me interesa on an evento with 4 interested
- **THEN** the button shows it as marked and the count shows 5

#### Scenario: Marking twice
- **WHEN** the same student sends Me interesa again for that evento
- **THEN** the count stays at 5

#### Scenario: Unmark
- **WHEN** the student activates Me interesa again to unmark it
- **THEN** the count goes back to 4

#### Scenario: Author marks their own evento
- **WHEN** the author sends Me interesa for their own evento
- **THEN** it is refused, and the ficha does not offer the button to the author

#### Scenario: Silenced account
- **WHEN** a silenced account activates Me interesa
- **THEN** it is refused, saying until when the account is silenced, and the count does not change

#### Scenario: Nobody sees who
- **WHEN** the author or a moderator looks at an evento with 5 interested
- **THEN** they see the number 5 and no list of accounts

### Requirement: Guardar
A signed-in account SHALL save and unsave a public evento. Saved eventos SHALL be visible only to that account, through the Guardados filter (see events/discovery). Saving SHALL NOT change the Me interesa count. The author MAY save their own evento.

#### Scenario: Student saves an evento
- **WHEN** a student saves an evento and then applies Guardados
- **THEN** the evento is listed, and its Me interesa count did not change

### Requirement: Sign-in for marking and saving
A signed-out visitor who activates Me interesa or Guardar SHALL be asked to sign in, and SHALL return to the same ficha or listing afterwards, with nothing marked until they activate the button again.

#### Scenario: Visitor activates Me interesa
- **WHEN** a signed-out visitor activates Me interesa on a ficha
- **THEN** they are asked to sign in and returned to that ficha

### Requirement: Marks follow the evento's visibility
Me interesa and Guardar SHALL be kept when an evento is hidden, retirado or deleted, but SHALL NOT be shown or counted on any public surface while the evento is not public. A deleted evento's marks SHALL never be shown again.

#### Scenario: Retirado and restored
- **WHEN** an evento with 7 interested is retirado and later restored by an accepted appeal
- **THEN** after the restore it shows 7 interested again
