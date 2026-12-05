## ADDED Requirements

### Requirement: Aviso ficha by intent
The ficha of an item aviso SHALL show a breadcrumb to its category, its photos with thumbnails, its description, price, facts and publication time, who publishes with a link to their profile, and the safety advice. The ficha of a tutoring aviso SHALL show the author, title, facultad, modality, price, the materias with links to each materia, and the availability. Neither SHALL show ratings, review counts or a contact channel before the contact request.

#### Scenario: Open an item aviso
- **WHEN** a visitor opens a public aviso «Vendo» with two photos
- **THEN** the ficha shows the first photo, a button for each photo and the link to the seller's profile, and no contact channel

#### Scenario: Open a tutoring aviso with composed availability
- **WHEN** a visitor opens a tutoring aviso whose schedule is «Lun y Mié · Tarde · cerca del parcial»
- **THEN** the availability shows as a grid with Lunes and Miércoles marked in the afternoon and the detail «cerca del parcial»

#### Scenario: Open a tutoring aviso with free-text availability
- **WHEN** the schedule is «Martes»
- **THEN** the ficha shows «Martes» as written and no grid

### Requirement: Similar avisos in the ficha
The ficha of an item aviso with a category SHALL list up to four other public avisos of that category, and SHALL show nothing when there are none or the list fails.

#### Scenario: Similar avisos exclude the current one
- **WHEN** the ficha of a «Calculadoras» aviso loads
- **THEN** the similar avisos come from the public listing for «Calculadoras» and do not include the aviso being viewed
