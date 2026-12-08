## MODIFIED Requirements

### Requirement: Public profile page
The system SHALL serve a perfil público at `/usuarios/<username>` that anyone can open without signing in. It SHALL show a header with the banner, the avatar with its frame, the display name or username, the título, the nivel as «Nv. N · Nombre» and «Miembro desde» with month and year. The profile card SHALL separate its cover (the selected banner or a neutral cover) from the compact identity row below it, followed by the bio, a divider and one compact row of real material/subject/badge counters. Contribution-derived counters SHALL be labelled as loaded contributions. Only its owner SHALL see the preview bar above it and edit/share actions within the identity block. A compact avatar MAY overlap the cover edge slightly, without obscuring identity content. Below the credential it SHALL show the aportes fijados above the contributions in the main column, with insignias destacadas, every public insignia with grado and edición, and the subject summary in the secondary column. Narrow screens SHALL stack the columns without losing content. A username that does not exist SHALL show a not-found page. The page SHALL apply the account's background, accent color and theme.

#### Scenario: Visitor opens a profile
- **WHEN** a visitor without a session opens `/usuarios/vale` for an account at nivel 5 with a banner and two insignias destacadas
- **THEN** the page shows the banner, avatar, name, «Nv. 5 · Siete vidas», «Miembro desde» with month and year, the two destacadas in the sidebar and pinned contributions above the contribution cards

#### Scenario: Unknown username
- **WHEN** someone opens `/usuarios/nadie-existe`
- **THEN** the system shows a not-found page

## ADDED Requirements

### Requirement: Public contribution composition
The public profile SHALL display contributions as cards with counted type filters, scoped statistics and a subject summary in a two-column desktop layout. Summaries derived from a loaded page SHALL explicitly say they cover loaded contributions, not a total. Existing banner, frame, featured badges, pinned items, pagination and privacy exclusions SHALL remain.

#### Scenario: Visitor filters loaded contributions
- **WHEN** a visitor selects Materiales or Experiencias
- **THEN** only matching loaded public contributions appear, with no private counts, exact points, career, year, email, sanctions or badge dates

#### Scenario: More contributions exist
- **WHEN** the public contributions response has more pages
- **THEN** the profile offers loading more and identifies the statistics as covering only loaded contributions

#### Scenario: Existing material category
- **WHEN** a published material has a resource category
- **THEN** the contribution and pinned-card APIs include that existing category, and the card reuses the subject/discovery category chip and icon with a Ver action

#### Scenario: Contribution cards share alignment
- **WHEN** contribution cards with different title or metadata lengths share a desktop row
- **THEN** their type chips, titles, metadata and bottom Ver actions share the same content tracks rather than vertically centering each card body
