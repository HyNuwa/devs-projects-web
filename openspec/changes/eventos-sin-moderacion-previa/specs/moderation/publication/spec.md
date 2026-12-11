## MODIFIED Requirements

### Requirement: Immediate publication
A new evento SHALL become `Publicado` immediately after passing its automatic checks, without moderator action. A contribution of any other type from an account that does not meet any revisión previa condition SHALL become `Publicado` as soon as it passes the automatic checks, without moderator action. A published material's file SHALL be downloadable and previewable immediately. Being published SHALL NOT be presented as an academic-correctness or verification claim.

#### Scenario: Established student uploads a material
- **WHEN** an account older than 7 days with a verified email and no retiro in the last 90 days uploads a valid material
- **THEN** the material is `Publicado` immediately and appears in its materia, search and preview

#### Scenario: Student publishes a reseña
- **WHEN** an account that meets no revisión previa condition submits a valid reseña de cursada or experiencia de final
- **THEN** it is `Publicado` immediately

### Requirement: Revisión previa for risky accounts
New eventos are exempt. Other contributions SHALL enter revisión previa when the author has a new account (7 days or less), unverified email, or a retiro in the last 90 days. A capability MAY define additional conditions. At submission the author SHALL be told in plain words why the contribution is waiting. A moderator SHALL either approve and publish it or reject it with a required reason.

#### Scenario: New account uploads a material
- **WHEN** an account created 2 days ago uploads a valid material
- **THEN** the material is `En revisión previa`, its file is not public, and the confirmation says it will be visible after review because the account is new

#### Scenario: Unverified email publishes a reseña
- **WHEN** an account with an unverified email submits a valid reseña
- **THEN** the reseña is accepted as `En revisión previa` and the confirmation says why

#### Scenario: New account publishes an evento
- **WHEN** an account in good standing created 2 days ago submits a valid evento
- **THEN** the evento is `Publicado` immediately and no revisión previa caso is opened

#### Scenario: Moderator approves a revisión previa
- **WHEN** a moderator approves content `En revisión previa`
- **THEN** it becomes `Publicado` and the approval is recorded with the moderator and date

#### Scenario: Moderator rejects a revisión previa
- **WHEN** a moderator rejects content `En revisión previa` with a reason
- **THEN** it becomes `Rechazado en revisión previa`, stays private, and its author sees the reason and date

### Requirement: Contributors are told the publication rules
Subir material, the reseña and experiencia forms, the evento form and the aviso form SHALL say that contributions are published immediately and that publication does not mean the content is correct, and SHALL link to the community rules. A public `/normas` page SHALL present the community rules in force for:
- materials, reseñas and experiencias
- eventos: real and related to university life, not business advertising; DevsProject takes no registrations or payments; new eventos are published immediately and can be reported
- Clasificados: direct contact with no payments or reservations through DevsProject; no offering to do assignments or exams for others; report suspicious notices
- convivencia
- what happens when something breaks them: retiro, sanciones (advertencia, silenciamiento and suspensión, with the suggested escalera) and appeals (once, within 14 days, reviewed by someone else, final answer)

It SHALL NOT describe features or processes that do not exist yet (such as tutor ratings).

#### Scenario: Visitor reads the rules
- **WHEN** anyone opens `/normas`
- **THEN** the page explains:
  - immediate publication and reporting
  - ocultamiento preventivo (3 qualified reports in 48 hours, or 1 qualified report of personal data)
  - retiro with a visible reason
  - the sanciones and how to appeal
  - the rules for eventos and Clasificados

#### Scenario: Student opens Subir material
- **WHEN** a signed-in student opens Subir material
- **THEN** the form states that the material is published immediately unless it needs revisión previa, and links to `/normas`

#### Scenario: Student opens Crear evento
- **WHEN** a signed-in student opens `/eventos/nuevo`
- **THEN** the form states that a new evento is published immediately, and links to `/normas`

#### Scenario: Student opens Publicar aviso
- **WHEN** a signed-in student opens `/clasificados/nuevo`
- **THEN** the form explains immediate publication and the review exception, and links to `/normas`
