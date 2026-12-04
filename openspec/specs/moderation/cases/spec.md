# moderation/cases Specification

## Purpose

Let the community flag published contributions, group those reportes into casos that moderators resolve once with a written reason, hide content early only on strong independent signals, and keep an immutable record of every moderation action.

## Requirements

### Requirement: Reporting published content
A signed-in user SHALL be able to report a visible material, reseña de cursada, experiencia de final, evento or aviso de Clasificados with one of the fixed reasons: spam o contenido repetido, insultos o acoso, expone datos personales, no relacionado con la materia, información posiblemente engañosa, or otro motivo with a required explanation of at most 1000 characters. For an evento or aviso, «no relacionado con la materia» SHALL read «no relacionado con la vida universitaria», and it keeps the same meaning in casos. A user SHALL NOT report their own content, content that is not publicly visible, or the same content twice.

#### Scenario: Student reports a material
- **WHEN** a signed-in student reports a published material for «no relacionado con la materia»
- **THEN** the report is recorded, joins the material's open caso (creating one if needed), and the material stays visible

#### Scenario: Student reports an evento
- **WHEN** a signed-in student reports a published evento for «no relacionado con la vida universitaria»
- **THEN** the report is recorded, joins the evento's open caso (creating one if needed), and the evento stays visible

#### Scenario: Second report from the same account
- **WHEN** the same account reports the same content again
- **THEN** the request is refused and the existing report is unchanged

#### Scenario: Author reports their own content
- **WHEN** the author tries to report their own reseña
- **THEN** the request is refused

#### Scenario: Visitor tries to report
- **WHEN** a signed-out visitor activates «Reportar»
- **THEN** they are asked to sign in and returned to the same content afterwards

#### Scenario: Student reports an aviso
- **WHEN** a signed-in student reports an available aviso for potentially misleading information
- **THEN** the report opens or joins that aviso's caso, and the caso is labeled with the aviso's title

### Requirement: Reports group into one caso per content
All open reportes about one piece of content SHALL belong to a single open caso de moderación. A caso SHALL be resolved once, and resolving it SHALL resolve all its reportes. After a caso is closed, new reportes about the same content SHALL open a new caso that shows the previous one as history.

#### Scenario: Three students report the same reseña
- **WHEN** three accounts report the same reseña with different reasons
- **THEN** there is one open caso listing the three reportes and their reasons

#### Scenario: New report after a dismissed caso
- **WHEN** content that moderation kept visible is reported again
- **THEN** a new caso opens and shows the earlier caso and its decision as history

### Requirement: Ocultamiento preventivo on strong signals
Content SHALL become `Oculto mientras se revisa` automatically when its open caso receives reportes from 3 distinct qualified accounts within 48 hours, or 1 reporte for «expone datos personales» from a qualified account. A qualified account has a verified email and is older than 7 days. A «datos personales» reporte from an unqualified account SHALL raise the caso's priority without hiding the content. Hiding SHALL be recorded as a system action and SHALL NOT deduct points.

#### Scenario: Three qualified reports in 48 hours
- **WHEN** three distinct qualified accounts report the same material within 48 hours
- **THEN** the material becomes `Oculto mientras se revisa`, the system action is recorded, and the author's points are unchanged

#### Scenario: Reports spread over time
- **WHEN** three qualified accounts report the same content over five days
- **THEN** the content stays visible and the caso stays open

#### Scenario: Personal-data report from a qualified account
- **WHEN** a qualified account reports a material for «expone datos personales»
- **THEN** the material is hidden immediately

#### Scenario: Personal-data report from a new account
- **WHEN** an account created yesterday reports content for «expone datos personales»
- **THEN** the content stays visible and its caso is marked high priority

### Requirement: Decisions on a caso
A moderator SHALL resolve a caso with one decision:
- **«Mantener visible»:** makes the content `Publicado`, dismisses all its reportes, and accepts an optional internal note.
- **«Retirar»:**
  - Makes the content `Retirado`, confirms all its reportes, removes the content from aggregates, and reverts the points it earned.
  - Requires a reason of at most 1000 characters that the author will see.
  - Offers «Advertir también». It is preselected when the author's paso sugerido is an advertencia, and when checked it gives the author an advertencia with the same reason, linked to the caso.
- **«Restaurar»:** applies to `Retirado` content, makes it `Publicado` again with its history intact, requires an internal reason, and re-awards its points.

Every decision SHALL record the moderator, the decision, the reason and the date.

#### Scenario: Moderator keeps a reported material
- **WHEN** a moderator decides «Mantener visible» on a caso whose material is hidden
- **THEN** the material is `Publicado` and visible again, every reporte of the caso is dismissed, and the caso is closed

#### Scenario: Moderator retires a reseña
- **WHEN** a moderator decides «Retirar» with a reason
- **THEN** the reseña is `Retirado`, leaves public views and the materia's aggregates, its reportes are confirmed, and its author sees the reason and date in Mis envíos

#### Scenario: Retire and warn in one step
- **WHEN** a moderator retires the first contribution of an account in 90 days and keeps «Advertir también» checked
- **THEN** the content is `Retirado` and the author's account has an advertencia with the same reason, linked to the caso

#### Scenario: Retire without a reason
- **WHEN** a moderator submits «Retirar» with an empty reason
- **THEN** the decision is refused

#### Scenario: Moderator restores a retired material
- **WHEN** a moderator restores a `Retirado` material with an internal reason
- **THEN** the same material is `Publicado` again and the 10 points reverted at retiro are awarded to its author again

### Requirement: Conflict of interest
A moderator SHALL NOT decide a caso about their own content, a caso in which they filed a reporte, or a revisión previa of their own content.

#### Scenario: Moderator opens a caso about their own material
- **WHEN** a moderator opens a caso about content they authored
- **THEN** the decision controls are unavailable and a decision request is refused

### Requirement: Points follow publication
A contribution's points SHALL be awarded when it becomes `Publicado` (on submission or on approval of a revisión previa), reverted when it becomes `Retirado`, and awarded again when it is restored or its retiro is overturned on appeal. Ocultamiento preventivo and revisión previa SHALL NOT award or deduct points. A contribution SHALL never hold more than one active award. Anonymous reseñas and experiencias earn no points, so moderation decisions about them SHALL NOT award or deduct points to their author. Amounts, caps, the «Me sirvió» and reporte points that follow these states, and the sanction freeze belong to `reputation/points`.

#### Scenario: Material published on upload
- **WHEN** a material is published immediately
- **THEN** its author receives 10 points once

#### Scenario: Reseña waiting for revisión previa
- **WHEN** a signed reseña enters `En revisión previa`
- **THEN** no points are awarded until a moderator approves it, and then 5 points are awarded once

#### Scenario: Retire and restore
- **WHEN** a published material is retired and later restored
- **THEN** its author's net points from publishing it are 10, not 20 and not 0

#### Scenario: Retiro of an anonymous reseña
- **WHEN** a moderator retires an anonymous reseña, and later it is restored
- **THEN** its author's points, level and account row are the same before the retiro, after it and after the restoration

### Requirement: Revelación de autor
Moderators SHALL see an anonymous entry's author as «Autor oculto». Seeing the author SHALL require a written reason of at most 300 characters and SHALL be recorded with the moderator, the entry, the reason and the date. Records of revelación de autor SHALL be visible only to ADMIN and SUPERADMIN. Content published under the author's name SHALL show the author to moderators directly.

#### Scenario: Moderator reveals an anonymous author
- **WHEN** a moderator writes a reason and activates «Ver autor» on an anonymous reseña
- **THEN** the author's account is shown and the revelación is recorded

#### Scenario: Reveal without a reason
- **WHEN** a moderator activates «Ver autor» with an empty reason
- **THEN** the author stays hidden

#### Scenario: Moderator browses the history
- **WHEN** a MODERATOR opens the history
- **THEN** revelación de autor entries are not listed; an ADMIN sees them

### Requirement: Immutable moderation history
Every moderation action SHALL be recorded in one append-only history. That includes:
- revisión previa approvals and rejections
- ocultamiento preventivo
- caso decisions and restorations
- revelación de autor
- sanciones and their lifting
- suspension proposals and their confirmation or rejection
- appeals and their answers
- role changes and changes to a moderator's facultades

Each record SHALL hold who acted (a person or the system), the action, the target, the date and the reason. The history SHALL name every action, and every reason the system records for a revisión previa, in plain words, never as an internal code. No user, including SUPERADMIN, SHALL be able to edit or delete a record through the product. Moderators SHALL be able to filter the history by action, actor, content and date. For MODERATOR, events about an account that came from a caso about anonymous content SHALL NOT be listed, with any filter. These are sanción events (advertencia, silenciamiento, suspensión, lifting, suspension proposal and its rejection) and appeals of those sanciones with their answers. Showing them would let a moderator match their reason, text and time with the account, and their mere existence would tell: «Advertir también» skips staff authors silently, so an advertencia row would say the hidden author is not staff. For MODERATOR, appeals of a retiro of anonymous content and their answers SHALL NOT show the reason either, as the read-only appeal does not show what the appellant wrote. For MODERATOR, the history SHALL list only events about content of their facultades and about accounts they can see (see moderation/scope), and SHALL NOT list role changes or changes to anyone's facultades. ADMIN and SUPERADMIN SHALL see everything.

#### Scenario: Automatic hiding appears in history
- **WHEN** the system hides content after three reportes
- **THEN** the history shows a record attributed to «Sistema» with the reason «3 reportes en 48 h»

#### Scenario: Sanction appears in history
- **WHEN** a moderator silences an account
- **THEN** the history shows who silenced which account, the reason and the end date

#### Scenario: Advertencia from an anonymous caso
- **WHEN** a MODERATOR opens the history after an advertencia was given from a caso about an anonymous reseña
- **THEN** the advertencia is not listed, whatever the filter, and an ADMIN sees it with the account, the reason, the caso and the content

#### Scenario: «Advertir también» on an anonymous caso by a staff author
- **WHEN** a moderator retires with «Advertir también» an anonymous reseña by a student and another by a moderator, and opens the history
- **THEN** neither retiro is followed by an advertencia in the moderator's history, so the two look the same

#### Scenario: Appeal of a sanción from an anonymous caso
- **WHEN** the author appeals that advertencia and a MODERATOR opens the history
- **THEN** the appeal record is not listed, and an ADMIN sees it

#### Scenario: Attempt to alter a record
- **WHEN** any client requests to update or delete a history record
- **THEN** no such operation exists and the record is unchanged

#### Scenario: Event of another facultad
- **WHEN** a moderator covering FI-UNJU opens the history after a retiro in another facultad
- **THEN** that retiro is not listed, and an admin sees it

#### Scenario: Sanctions and revisión previa in plain words
- **WHEN** a moderator opens the history after a suspension proposal, a silenciamiento and a revisión previa opened for a new account
- **THEN** the rows read «Suspensión propuesta», «Silenciamiento» and «Revisión previa abierta» with the reason «Cuenta nueva», and no internal code is shown

### Requirement: Moderation panel
The moderation panel SHALL be available only to MODERATOR, ADMIN and SUPERADMIN, and SHALL offer the Casos, Correcciones, Usuarios, Apelaciones and Historial tabs. Correcciones lists the correction suggestions that their authors did not decide within 7 days (see academic-resources/corrections).

Every tab SHALL show only the work and accounts within the viewer's alcance de moderación (see moderation/scope). Casos SHALL list open work in these groups, in this order:
1. Vencidos: casos past their response time, meaning 48 hours for hidden content and 7 days for everything else, most overdue first.
2. Ocultos preventivamente.
3. Revisión previa.
4. Reportados.

Outside Vencidos, each group SHALL be ordered by urgency: hidden first, then high-priority casos, then casos with a priority reporte (see reputation/trust-privileges), then by number of reportes, then oldest first.

A caso in Vencidos SHALL be marked «Vencido» both in the list and in its detail, and the remaining time SHALL NOT be shown once it is past. For each caso, Casos SHALL show the content preview, its reportes with reasons, the author (or «Autor oculto» with «Ver autor»), previous casos, and the decision controls with the required reason. J and K SHALL move to the next and previous caso. V and R SHALL open the «Mantener visible» and «Retirar» actions with focus on the reason field, and SHALL NOT decide on their own.

ADMIN and SUPERADMIN SHALL see a notice in the panel with the number of overdue casos and a link to them. The panel tabs SHALL show counts of pending casos, corrections and appeals.

#### Scenario: Moderator works the queue with the keyboard
- **WHEN** a moderator presses J on the Casos list
- **THEN** the next caso opens (K goes back to the previous one); pressing R opens «Retirar» with focus on the reason field and nothing is decided until they confirm

#### Scenario: Student opens the panel URL
- **WHEN** a signed-in USER opens `/admin`
- **THEN** access is refused

#### Scenario: Panel tabs
- **WHEN** a moderator opens the panel
- **THEN** it shows the Casos, Correcciones, Usuarios, Apelaciones and Historial tabs

#### Scenario: Overdue caso
- **WHEN** a caso of hidden content has been open for more than 48 hours
- **THEN** it appears in Vencidos at the top of Casos, and admins see the overdue count in the panel

#### Scenario: Priority reporte
- **WHEN** two reported casos have one reporte each, and one of those reportes is priority
- **THEN** the caso with the priority reporte comes first in Reportados, after any high-priority caso

#### Scenario: Counts follow the facultades
- **WHEN** a moderator covering FI-UNJU opens the panel while another facultad has three open casos
- **THEN** those casos appear neither in Casos nor in the tab counts

#### Scenario: Overdue caso detail
- **WHEN** a moderator opens a hidden caso that has been open for more than 48 hours
- **THEN** its detail is marked «Vencido», as in the list, and it does not read «Quedan 0 h»

### Requirement: Organizer verification work
The panel SHALL offer an Organizadores view. ADMIN and SUPERADMIN SHALL be able to approve, reject and revoke verification with a reason. A MODERATOR SHALL be able to review and remove members of verified agrupaciones only within their alcance and without access to official contacts.

#### Scenario: Moderator views a verified agrupación
- **WHEN** a MODERATOR opens an agrupación in their alcance
- **THEN** they can remove members but cannot see the official contact or decide verification

### Requirement: Organizer moderation history
The shared immutable history SHALL record verification decisions and staff member removals with actor, agrupación, action, date and reason, plus the user for member removals. Verification decisions SHALL be visible only to ADMIN and SUPERADMIN. Member removals SHALL follow alcance.

#### Scenario: Audited withdrawal
- **WHEN** an ADMIN withdraws verification with a reason
- **THEN** Historial shows the actor, agrupación, action, date and reason without exposing the official contact

#### Scenario: Scoped removal
- **WHEN** a MODERATOR removes a publishing member of an agrupación from a facultad they cover with a reason
- **THEN** the member loses publishing access and the removal is visible only to staff with the required alcance
