## MODIFIED Requirements

### Requirement: Public profile page
The system SHALL serve a perfil público at `/usuarios/<username>` that anyone can open without signing in. It SHALL show a header with the banner, the avatar with its frame, the display name or username, the título, the nivel as «Nv. N · Nombre» and «Miembro desde» with month and year. The profile card SHALL retain a separate selected or neutral cover above the credential. Its personal block SHALL show the avatar with level chip underneath, CREDENCIAL DEVSPROJECT eyebrow, name with orange dot, username/member-since and bio. There SHALL be no header contribution/experience/tutoring counts, metric row, exact points, progress bar or declared study/faculty line. Only the owner SHALL see edit/share actions and the preview bar above it. One heart-labelled total MAY show the real helpfulness count on the account's public, undeleted materials, including FINAL material files but never reseñas or final experiences. Below the credential it SHALL show the aportes fijados above the contributions in the main column, with insignias destacadas, every public insignia with grado and edición, and the subject summary in the secondary column. Narrow screens SHALL stack the columns without losing content. A username that does not exist SHALL show a not-found page. The page SHALL apply the account's background, accent color and theme.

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

### Requirement: Public material helpfulness projection
The existing public profile API SHALL add a real helpfulness total and contribution counts for published undeleted materials and published non-anonymous community contributions. Every material vote counted in the total SHALL belong to that author and an eligible material; votes on other authors' or nonpublic materials SHALL NOT contribute. Material contribution and pinned-card projections SHALL include the existing helpfulness count. No voting semantics change; FINAL material files remain eligible under academic-resources/trust, while reviews and final experiences remain without helpfulness under academic-community/discovery.

#### Scenario: Public recognition includes a FINAL material
- **WHEN** an author has helpfulness on a published APUNTE and a published FINAL, plus votes on hidden/deleted materials
- **THEN** the total counts only the two public materials and their cards keep their real helpfulness counts, without exposing private recognition or moderation data

#### Scenario: Shared material cards on a profile
- **WHEN** a visitor browses public profile materials
- **THEN** the existing subject MaterialCard is reused with the type chip/icon, file icon, blue subject link, ciclo/file context, real helpfulness and Ver action
- **AND** icon-labelled Materiales/Experiencias tabs use verified public totals, a sort control orders the loaded contributions, and a bounded footer expands or loads more actual contributions
