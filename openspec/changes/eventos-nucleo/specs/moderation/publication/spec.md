## MODIFIED Requirements

### Requirement: Shared publication status
Every material, reseña de cursada, experiencia de final and evento SHALL have exactly one publication status: `Publicado`, `En revisión previa`, `Rechazado en revisión previa`, `Oculto mientras se revisa` or `Retirado`. Only `Publicado` content, and `Oculto mientras se revisa` content that has been hidden for more than 7 days, SHALL appear in public lists, search, materia views, aggregates, preview, comments, download, the eventos listing, calendar and ficha, and the Portada. Permanent deletion by the author SHALL remain separate from these statuses.

#### Scenario: Public reads exclude non-public statuses
- **WHEN** a material is `En revisión previa`, `Rechazado en revisión previa`, `Oculto mientras se revisa` (hidden 7 days or less) or `Retirado`
- **THEN** it is absent from every public list, search result, materia view, aggregate, preview, comment surface and download route

#### Scenario: Retirado evento
- **WHEN** an evento is `Retirado`
- **THEN** it is absent from the eventos listing, the calendar, search and the Portada, and its ficha answers as not found to everyone but its author

#### Scenario: Hidden content is not hidden indefinitely
- **WHEN** content has been `Oculto mientras se revisa` for more than 7 days and no moderator has decided its caso
- **THEN** it appears publicly again and its caso stays open and flagged as overdue

### Requirement: Revisión previa for risky accounts
A contribution SHALL enter `En revisión previa` instead of being published when its author's account is younger than 7 days, has not verified its email, or had content `Retirado` within the last 90 days. A capability MAY add conditions for its own content type (see events/publishing). The author SHALL be told at submission that the contribution is waiting for review and why, in plain words. A moderator SHALL either approve it (it becomes `Publicado`) or reject it with a required reason (it becomes `Rechazado en revisión previa`).

#### Scenario: New account uploads a material
- **WHEN** an account created 2 days ago uploads a valid material
- **THEN** the material is `En revisión previa`, its file is not public, and the confirmation says it will be visible after review because the account is new

#### Scenario: Unverified email publishes a reseña
- **WHEN** an account with an unverified email submits a valid reseña
- **THEN** the reseña is accepted as `En revisión previa` and the confirmation says why

#### Scenario: New account publishes an evento
- **WHEN** an account created 2 days ago publishes a valid evento
- **THEN** the evento is `En revisión previa` and the confirmation says it will be visible after review because the account is new

#### Scenario: Moderator approves a revisión previa
- **WHEN** a moderator approves content `En revisión previa`
- **THEN** it becomes `Publicado` and the approval is recorded with the moderator and date

#### Scenario: Moderator rejects a revisión previa
- **WHEN** a moderator rejects content `En revisión previa` with a reason
- **THEN** it becomes `Rechazado en revisión previa`, stays private, and its author sees the reason and date

### Requirement: Contributors are told the publication rules
Subir material, the reseña and experiencia forms and the evento form SHALL say that contributions are published immediately and that publication does not mean the content is correct, and SHALL link to the community rules. A public `/normas` page SHALL present the community rules in force for:
- materials, reseñas and experiencias
- eventos: real and related to university life, not business advertising; DevsProject takes no registrations or payments; revisión previa for authors with 2 or more eventos retirados and for shortened links
- convivencia
- what happens when something breaks them: retiro, sanciones (advertencia, silenciamiento and suspensión, with the suggested escalera) and appeals (once, within 14 days, reviewed by someone else, final answer)

It SHALL NOT describe features or processes that do not exist yet (Clasificados, verified organizers).

#### Scenario: Visitor reads the rules
- **WHEN** anyone opens `/normas`
- **THEN** the page explains:
  - immediate publication and reporting
  - ocultamiento preventivo (3 qualified reports in 48 hours, or 1 qualified report of personal data)
  - retiro with a visible reason
  - the sanciones and how to appeal
  - the rules for eventos

  It contains no section on Clasificados or verified organizers.

#### Scenario: Student opens Subir material
- **WHEN** a signed-in student opens Subir material
- **THEN** the form states that the material is published immediately unless it needs revisión previa, and links to `/normas`

#### Scenario: Student opens Crear evento
- **WHEN** a signed-in student opens `/eventos/nuevo`
- **THEN** the form states that the evento is published immediately unless it needs revisión previa, and links to `/normas`
