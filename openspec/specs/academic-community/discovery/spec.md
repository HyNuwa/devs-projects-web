# academic-community/discovery Specification

## Purpose

Provide distinct, trustworthy discovery and publication flows for course reviews and final-exam experiences while preserving the materia context, author control, privacy choices, and moderation evidence of every entry.

## Requirements

### Requirement: Reviews and final experiences remain distinct
The system SHALL treat a `Reseña de cursada` as evidence about one completed cursada and an `Experiencia de final` as evidence about one final-exam attempt. The Experiencias section SHALL open at `/experiencias` and show a materia's experiencias at `/experiencias/<código>` (see academic-community/experiences), and SHALL keep the separate public entrances `/resenas` and `/finales` as the full lists of each type, preserving the materia hub as their canonical academic context. Records and filters SHALL stay separate per type. The landing MAY interleave both types by publication date when every card carries its type; a materia summary MAY present the figures of both types side by side when every figure names its type, and the only figure that adds both SHALL be the headline count of experiencias.

#### Scenario: User enters community discovery
- **WHEN** a user opens Experiencias from the primary navigation
- **THEN** they land on `/experiencias`, whose «Ver todas» links lead to `/resenas` and `/finales`, labelled `Reseñas` and `Finales`, and no list applies the filters of one type to the other

#### Scenario: Entry appears in aggregate and materia contexts
- **WHEN** the same entry is visible on the landing, in aggregate discovery, its detail route, and its materia page
- **THEN** every view derives from the same source record and presents consistent academic facts and labels

#### Scenario: Mixed feed keeps the types apart
- **WHEN** «Recién publicadas» shows a reseña next to a final
- **THEN** each card states «Reseña de cursada» or «Experiencia de final», and no figure other than the «N experiencias» headline adds both types

### Requirement: Community publication requires only authentication
The system SHALL require an authenticated account to publish, edit, or delete a course review or final experience, but SHALL NOT require verified email, verified enrollment, or an attestation checkbox as a condition for accepting a submission. Accepted submissions from accounts that meet a revisión previa condition (see `moderation/publication`) SHALL wait for moderator approval before becoming public.

#### Scenario: Authenticated account publishes
- **WHEN** an authenticated account that meets no revisión previa condition submits a valid review or final experience
- **THEN** the system accepts and publishes it immediately and applies the configured technical anti-spam controls

#### Scenario: Unverified account publishes
- **WHEN** an authenticated account with an unverified email submits a valid review or final experience
- **THEN** the system accepts it, keeps it in revisión previa, and tells the author why

#### Scenario: Anonymous visitor attempts publication
- **WHEN** an unauthenticated visitor attempts to publish community content
- **THEN** the system requests sign-in and preserves a validated same-origin return path

### Requirement: Course reviews represent independent cursadas
The system SHALL store each submitted course review as an independent cursada record, including when the same author reviews the same materia more than once in the same ciclo lectivo. It SHALL NOT silently overwrite or merge an earlier review.

#### Scenario: Same student reviews two cursadas in one year
- **WHEN** an author submits a second valid review for the same materia and ciclo lectivo
- **THEN** both reviews remain separate and independently readable

#### Scenario: Submission resembles a probable duplicate
- **WHEN** a new review closely matches a recent review by the same author for the same materia and context
- **THEN** the system warns about the probable duplicate but allows the author to confirm and publish it as a distinct cursada

### Requirement: Course-review evidence is explicit
A newly published course review SHALL declare materia, ciclo lectivo, a one-to-five-star recommendation, one result from `Promoción`, `Regular`, or `Libre`, one cursada situation, and a narrative between 30 and 4,000 characters. It MAY declare one principal professor, a franja horaria, one difficulty from `Muy baja`, `Baja`, `Media`, `Alta`, or `Muy alta`, and, only when the result is `Promoción`, a nota de promoción as an integer from 1 to 10; it SHALL NOT collect cuatrimestre. A nota de promoción sent with any other result SHALL be refused, and changing the result away from `Promoción` in the form SHALL clear it.

#### Scenario: Student submits a complete review
- **WHEN** an authenticated student submits every required field within its allowed range
- **THEN** the system creates a new review and preserves all declared optional context without inferring omitted facts

#### Scenario: Student identifies recurrence
- **WHEN** an author selects their cursada situation
- **THEN** the accepted values are `Primera cursada`, `Primera recursada`, `Segunda o más recursadas`, and `Prefiero no responder`

#### Scenario: Professor is not in the catalog
- **WHEN** an author wants to identify a principal professor who is not selectable from the catalog
- **THEN** the system accepts one manually entered professor name instead of blocking publication

#### Scenario: Student declares a nota de promoción
- **WHEN** an author chooses `Promoción` and enters 8 in «¿Con qué nota promocionaste?»
- **THEN** the review stores the grade and presents its result as «Promoción · 8»

#### Scenario: Nota de promoción without Promoción
- **WHEN** a request declares a nota de promoción with the result `Regular` or `Libre`, or a nota outside 1 to 10
- **THEN** the system rejects it with field-specific guidance and preserves the entered values

#### Scenario: Review input is invalid
- **WHEN** the result is absent, the recommendation is outside one to five, the year is invalid, or the narrative is outside 30 to 4,000 characters
- **THEN** the system rejects publication with field-specific guidance and preserves the entered values

### Requirement: Final experiences represent independent attempts
The system SHALL allow an author to publish multiple final experiences for the same materia. A newly published experience SHALL declare materia, year, exam period, format, an outcome from `Aprobado`, `Desaprobado`, or `Prefiero no decir`, and one narrative between 30 and 4,000 characters. Preparation and topics MAY also be declared as the structured facts of the next requirement; advice stays in the narrative.

#### Scenario: Student publishes another attempt
- **WHEN** an author submits a valid experience for a later or repeated attempt at the same final
- **THEN** the system creates a separate record without replacing previous attempts

#### Scenario: Final narrative is invalid
- **WHEN** the submitted narrative is shorter than 30 or longer than 4,000 characters
- **THEN** the system rejects publication with field-specific guidance and preserves the entered values

#### Scenario: Outcome is missing
- **WHEN** a new experience is submitted without an outcome
- **THEN** the system rejects it with field-specific guidance and preserves the entered values

### Requirement: Optional final context remains semantically bounded
A new final experience SHALL declare an integer grade from zero to ten when its outcome is `Aprobado` or `Desaprobado`, and SHALL NOT accept a grade with `Prefiero no decir`; the grade SHALL NOT be used to infer or correct the outcome. It MAY declare:
- the examiner, one professor from the catalog or one manually written name;
- a dificultad de teoría and a dificultad de práctica, each an integer from 1 to 5, independent of each other;
- the profesores en la mesa as a count from 1 to 10;
- the tiempo del examen from 10 to 480 minutes, meaning the time given to solve a written exam or the length of the student's own oral exam, never the waiting time;
- the preparación as a lead time from 1 to 365 days and a time per day from 30 to 960 minutes, independent of each other;
- up to ten temas que tomaron, each 2 to 60 characters after collapsing whitespace, with duplicates that differ only in case or spacing kept once.

The form SHALL NOT ask for an exact exam date, a franja horaria or a verbal difficulty. Older experiences that carry those facts SHALL keep and present them, and editing SHALL NOT clear them.

#### Scenario: Student supplies outcome and grade
- **WHEN** an author declares `Aprobado` or `Desaprobado` with a grade from zero to ten
- **THEN** the system stores and presents both facts exactly as declared

#### Scenario: Grade lacks an explicit outcome
- **WHEN** an author declares `Aprobado` or `Desaprobado` without a grade, or sends a grade with `Prefiero no decir`
- **THEN** the system rejects it with field-specific guidance, without inferring an outcome or a grade

#### Scenario: Student declares the mesa and the preparation
- **WHEN** an author declares 3 profesores en la mesa, 180 minutes, a lead time of 21 days and 60 minutes per day
- **THEN** the experience presents «Mesa de 3 profesores · 3 horas» and «Preparación: 3 semanas, 1 h por día», with «Unas 21 horas de estudio en total» as an estimate

#### Scenario: Only one preparation fact
- **WHEN** an author declares the lead time but not the time per day
- **THEN** the experience presents the lead time alone and no total

#### Scenario: Repeated topics
- **WHEN** an author enters «Integrales dobles», «integrales  dobles» and «Teorema de Green»
- **THEN** the experience keeps «Integrales dobles» and «Teorema de Green»

#### Scenario: Out-of-range context
- **WHEN** a request declares eleven topics, a topic of one character, 0 profesores, 5 minutes, a dificultad of 6 or a lead time of 400 days
- **THEN** the system rejects it with field-specific guidance and preserves the entered values

#### Scenario: Student omits optional final context
- **WHEN** an experience has no examiner, dificultad, mesa, tiempo, preparación or temas
- **THEN** the system accepts the experience and omits those facts from its public presentation

#### Scenario: Older final with a date and a verbal difficulty
- **WHEN** an author edits an older experience that declared an exam date, a franja and a verbal difficulty
- **THEN** the form does not ask for them, saving keeps them, and the detail still presents them

### Requirement: Public identity is selected per entry
Every course review and final experience SHALL retain its authenticated author internally and SHALL allow that author to publish the individual entry either under their username or as `Anónimo`. The choice SHALL be made when publishing and SHALL NOT change by editing. Changing it later would move the author's points at that moment and point at them; to change it, the author deletes the entry and publishes it again. When anonymous publication is selected, the form SHALL say «Las publicaciones anónimas no suman puntos».

#### Scenario: Author publishes under username
- **WHEN** an author does not enable anonymous publication
- **THEN** the public entry displays the account username without requiring a display name

#### Scenario: Author publishes anonymously
- **WHEN** an author enables anonymous publication for an entry
- **THEN** public responses display `Anónimo` with the marca de anónimo, the same mark for every anonymous entry and never a user avatar, without profile link or stable anonymous alias, while the author and authorized moderators retain access to the real ownership record

#### Scenario: Author edits an anonymous entry
- **WHEN** the author edits an anonymous reseña and the request asks to publish it under their username
- **THEN** the content changes are saved and the reseña stays anonymous

#### Scenario: Anonymous choice in the form
- **WHEN** an author selects anonymous publication in the reseña or experiencia form
- **THEN** the form shows «Las publicaciones anónimas no suman puntos», and the edit form shows the choice without letting it change

### Requirement: Aggregate course recommendation is transparent
The system SHALL calculate the displayed course recommendation from every distinct, publicly visible course review, including anonymous and multiple legitimate reviews by the same author, and SHALL show both the average and contributing review count.

#### Scenario: Subject has visible reviews
- **WHEN** a subject has one or more publicly visible course reviews
- **THEN** the interface presents an average and count such as `4,3 ★ · 18 reseñas` without implying academic verification

#### Scenario: Review is removed from public view
- **WHEN** a moderator removes a review or its author permanently deletes it
- **THEN** that review no longer contributes to the public average or count

### Requirement: Review discovery is filterable and shareable
The `/resenas` entrance SHALL default to the most recent reviews, support ascending and descending star order, and support URL-backed filters for materia, ciclo lectivo, principal professor, difficulty, and cursada situation.

#### Scenario: User filters reviews
- **WHEN** a user applies supported review filters or sort order
- **THEN** the result set updates and the URL can restore the same public view after reload or sharing

#### Scenario: No reviews match
- **WHEN** valid review filters return no entries
- **THEN** the interface preserves the filters, explains the empty result, and offers a way to clear or revise them

### Requirement: Final discovery is filterable and shareable
The `/finales` entrance SHALL order by exact exam date descending when known and otherwise by publication date descending. It SHALL support URL-backed filters for materia, year, exam period, examiner or professor, format, and outcome, and SHALL NOT offer grade-based ordering.

#### Scenario: User filters final experiences
- **WHEN** a user applies supported final filters
- **THEN** the result set updates without fetching every materia hub client-side and the URL restores the same public view

#### Scenario: Experiences have mixed date completeness
- **WHEN** some matching experiences include an exact exam date and others do not
- **THEN** the system applies the documented date fallback deterministically and preserves stable pagination

### Requirement: Community discovery offers professor name suggestions
Reseñas and Finales SHALL let users search the professor catalog by name rather than restrict selection to the first page. Only an applied professor ID SHALL filter the listing.

#### Scenario: The professor is beyond the first page
- **WHEN** the user types a name matching a professor beyond the first catalog page
- **THEN** the listing offers the matching professor without changing the URL until the selected filter is applied
- **AND** the applied professor can be restored by ID from a shared URL

### Requirement: Community summaries lead to shareable details
Aggregate lists, the Experiencias landing and the materia page SHALL present every entry with the experiencia card of academic-community/experiences: a bounded narrative excerpt, compact academic facts, and one explicit `Leer completa` action. Full entries SHALL be available at `/resenas/:id` and `/finales/:id`, with a visible link back to their materia context. A final's detail SHALL present every declared fact, including the mesa, tiempo, preparación and temas que tomaron; the card SHALL NOT list the temas.

#### Scenario: Course-review card is rendered
- **WHEN** a visible course review is summarized
- **THEN** the card shows its stars without a long visible rating label, exposes an accessible recommendation name, presents known year/result/nota de promoción/difficulty/cursada/professor context, and bounds the narrative preview

#### Scenario: Final-experience card is rendered
- **WHEN** a visible final experience is summarized
- **THEN** the card presents known exam facts and a bounded narrative excerpt without fabricating missing examiner, outcome, grade, date, or difficulty data

#### Scenario: User opens full community content
- **WHEN** a user activates `Leer completa`
- **THEN** the corresponding shareable detail route presents the complete source record and its canonical materia link

#### Scenario: Final detail with every fact
- **WHEN** a user opens a final that declared mesa, tiempo, preparación and three temas
- **THEN** the detail shows «Mesa de 3 profesores · 3 horas», the preparación with its estimated total, «Teoría 4/5 · Práctica 3/5» and the three temas as chips

### Requirement: Authors control their published entries
An author SHALL be able to edit or permanently delete their own review or final experience. An entry whose authored content has changed after publication SHALL display `Editada · <fecha>` using its last edit date. Saving an edit SHALL require the fields a new entry requires; when an older entry lacks one, the edit form SHALL say which fact is missing and ask for it, and the stored entry SHALL NOT receive invented values.

#### Scenario: Author edits an entry
- **WHEN** the authenticated owner submits a valid edit
- **THEN** the system updates that entry, preserves its identity and creation date, and publicly displays its last edit date

#### Scenario: Author edits an older final without outcome
- **WHEN** the owner opens the edit form of a final that never declared an outcome
- **THEN** the form marks the outcome as missing and does not save until an outcome, and a grade when required, are declared

#### Scenario: Author deletes an entry
- **WHEN** the authenticated owner confirms permanent deletion
- **THEN** the system deletes the entry and removes it from discovery, detail access, materia views, and aggregates

### Requirement: Community content does not become professor ranking or a social thread
Stars and difficulty SHALL describe the declared cursada or final experience and SHALL NOT be aggregated into professor scores, professor rankings, or valorative professor profiles. Course reviews and final experiences SHALL NOT gain `Me sirvió`, nested comments, or reply threads in this change.

#### Scenario: Professor appears on multiple entries
- **WHEN** a professor is associated with multiple reviews or final experiences
- **THEN** the system may filter those entries by professor but does not calculate or display a professor rating or ranking

#### Scenario: User reads an entry
- **WHEN** a user views a course review or final experience
- **THEN** the available community interactions exclude helpfulness voting, nested comments, and replies

### Requirement: Community discovery handles bounded states
Both aggregate entrances and both detail routes SHALL provide accessible loading, empty, partial-data, not-found, removed, error, and retry states without fabricating platform-scale claims.

#### Scenario: Aggregate request fails
- **WHEN** a review or final discovery request fails
- **THEN** the interface preserves active filters and offers a retry action

#### Scenario: Detail is unavailable
- **WHEN** a public detail request targets a missing, deleted, or moderator-removed entry
- **THEN** the interface presents the appropriate bounded unavailable state without exposing private ownership or moderation data
