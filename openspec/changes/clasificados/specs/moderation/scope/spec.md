## MODIFIED Requirements

### Requirement: Facultad of a caso
A caso, a correction suggestion and an appeal of a caso decision SHALL belong to the facultad of the materia of the content they are about. For an evento or an aviso de Clasificados they SHALL belong to the content's own facultad. The facultad SHALL be read from the content when needed and never stored separately. A caso about content without a materia or a facultad SHALL belong to no facultad, and only ADMIN and SUPERADMIN SHALL handle it.

#### Scenario: Material moved by a correction
- **WHEN** an accepted correction moves a reported material to another materia of the same facultad
- **THEN** its caso stays in that facultad

#### Scenario: Evento caso
- **WHEN** an FI evento is reported
- **THEN** its caso belongs to FI, so FI moderators see it and moderators of other facultades do not

#### Scenario: Evento moved to another facultad
- **WHEN** the author of a reported evento edits its facultad from FI to FCE
- **THEN** its open caso belongs to FCE from then on

#### Scenario: Content without a materia
- **WHEN** a caso exists about content that has neither a materia nor a facultad
- **THEN** no MODERATOR sees it, and admins do

#### Scenario: Aviso caso
- **WHEN** an aviso associated with FI is reported, even if it mentions no materia
- **THEN** its caso belongs to FI and is not accessible to moderators of other facultades
