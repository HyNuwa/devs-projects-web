## MODIFIED Requirements

### Requirement: An evento is always signed
An evento SHALL never be anonymous or have a free-text organizer. The ficha SHALL link to its author's public profile. «Quién organiza» SHALL show the currently verified agrupación and its backing label, or the author's name and «Publicado por la comunidad» otherwise.

#### Scenario: Ficha of a community evento
- **WHEN** anyone opens the ficha of an evento published by @max without verified backing
- **THEN** «Quién organiza» shows Max linking to `/usuarios/max`, with «Publicado por la comunidad»

## ADDED Requirements

### Requirement: Publishing on behalf of an agrupación
On creation, the responsible account or a publishing member MAY choose the backing of their verified agrupación. The server SHALL refuse unverified or unauthorized backing and SHALL NOT allow it to be changed after creation. The existing publication and revisión previa rules SHALL still apply.

#### Scenario: Member publishes for a verified organizer
- **WHEN** Max submits an evento choosing the verified Club de Programación, as an authorized member
- **THEN** the club is shown as its verified organizer and Max remains its signed author

#### Scenario: Revocation races event creation
- **WHEN** a form was opened with an eligible organizer choice and the verification or membership is withdrawn before the creation commits
- **THEN** a creation ordered after withdrawal is refused without creating an evento under that organizer
