## MODIFIED Requirements

### Requirement: Shared publication status
Every material, reseña de cursada, experiencia de final, evento and aviso de Clasificados SHALL have exactly one publication status: `Publicado`, `En revisión previa`, `Rechazado en revisión previa`, `Oculto mientras se revisa` or `Retirado`. Only `Publicado` content, and `Oculto mientras se revisa` content that has been hidden for more than 7 days, SHALL appear in public lists, search, materia views, aggregates, preview, comments, download, the eventos listing, calendar and ficha, and the Portada. An aviso must also be available as defined in classifieds/publishing. Permanent deletion by the author SHALL remain separate from these statuses.

#### Scenario: Public reads exclude non-public statuses
- **WHEN** a material is `En revisión previa`, `Rechazado en revisión previa`, `Oculto mientras se revisa` (hidden 7 days or less) or `Retirado`
- **THEN** it is absent from every public list, search result, materia view, aggregate, preview, comment surface and download route

#### Scenario: Retirado evento
- **WHEN** an evento is `Retirado`
- **THEN** it is absent from the eventos listing, the calendar, search and the Portada, and its ficha answers as not found to everyone but its author

#### Scenario: Retirado aviso
- **WHEN** an aviso is `Retirado`
- **THEN** it is absent from Clasificados, saves and search and its public detail, photo and contact routes disclose nothing

#### Scenario: Hidden content is not hidden indefinitely
- **WHEN** content has been `Oculto mientras se revisa` for more than 7 days and no moderator has decided its caso
- **THEN** it appears publicly again and its caso stays open and flagged as overdue

### Requirement: Authors see the status of their contributions
In Mis envíos, the signed-in author SHALL see every material, reseña, experiencia and aviso de Clasificados they contributed, including anonymous ones, with its publication status, the latest decision reason when there is one, and its date. Authors SHALL NOT see who decided, who reported, or who answered an appeal. Depending on the status:
- `Oculto mientras se revisa` SHALL be explained as temporary.
- `Retirado` SHALL show the retiro reason. It SHALL offer «Apelar» within 14 days of the retiro when it has not been appealed, and SHALL show the status and answer of its appeal when there is one.
- `Rechazado en revisión previa` SHALL offer editing and resubmitting.

Mis envíos SHALL also have a Sanciones section listing the account's sanciones with their type, reason, dates, «Apelar» while appealable, and the appeal's status and answer.

#### Scenario: Author checks a retired reseña
- **WHEN** the author opens Mis envíos after their reseña was retired
- **THEN** the entry shows `Retirado`, the reason written by moderation, the date and «Apelar», without the moderator's identity

#### Scenario: Author checks hidden content
- **WHEN** the author's material is `Oculto mientras se revisa`
- **THEN** Mis envíos shows it as hidden while moderation reviews it, with no points deducted yet

#### Scenario: Author sees an appeal's answer
- **WHEN** the appeal of a retired material was rejected
- **THEN** the entry shows `Retirado`, the appeal's answer and its reason, and no «Apelar»

#### Scenario: Author checks their sanciones
- **WHEN** a silenced author opens Mis envíos
- **THEN** the Sanciones section shows the silenciamiento, its reason, its end date and «Apelar»

#### Scenario: Another user looks for someone's submissions
- **WHEN** a signed-in user requests another account's submissions
- **THEN** the request is refused

### Requirement: Contributors are told the publication rules
Subir material, the reseña and experiencia forms, the evento form and the aviso form SHALL say that contributions are published immediately and that publication does not mean the content is correct, and SHALL link to the community rules. A public `/normas` page SHALL present the community rules in force for:
- materials, reseñas and experiencias
- eventos: real and related to university life, not business advertising; DevsProject takes no registrations or payments; revisión previa for authors with 2 or more eventos retirados and for shortened links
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
- **THEN** the form states that the evento is published immediately unless it needs revisión previa, and links to `/normas`

#### Scenario: Student opens Publicar aviso
- **WHEN** a signed-in student opens `/clasificados/nuevo`
- **THEN** the form explains immediate publication and the review exception, and links to `/normas`
