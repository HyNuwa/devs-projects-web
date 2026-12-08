## MODIFIED Requirements

### Requirement: Public profile page
The system SHALL serve a perfil público at `/usuarios/<username>` that anyone can open without signing in. It SHALL show a header with the banner, the avatar with its frame, the display name or username, the título, the nivel as «Nv. N · Nombre» and «Miembro desde» with month and year. The profile card SHALL retain a separate selected or neutral cover above the credential. Its personal block SHALL show the avatar with level chip underneath, name with orange dot, username/member-since and bio. There SHALL be no header contribution/experience/tutoring counts, metric row, exact points, progress bar or declared study/faculty line. Only the owner SHALL see edit/share actions and the preview bar above it. One heart-labelled total MAY show the real helpfulness count on the account's public, undeleted materials, including FINAL material files but never reseñas or final experiences. Below the credential it SHALL show the aportes fijados above the contributions in the main column, with insignias destacadas, every public insignia with grado and edición, and the subject summary in the secondary column. Narrow screens SHALL stack the columns without losing content. A username that does not exist SHALL show a not-found page. The page SHALL apply the account's background, accent color and theme.

#### Scenario: Visitor opens a profile
- **WHEN** a visitor without a session opens `/usuarios/vale` for an account at nivel 5 with a banner and two insignias destacadas
- **THEN** the page shows the banner, avatar, name, «Nv. 5 · Siete vidas», «Miembro desde» with month and year, the two destacadas in the sidebar and pinned contributions above the contribution cards

#### Scenario: Unknown username
- **WHEN** someone opens `/usuarios/nadie-existe`
- **THEN** the system shows a not-found page

#### Scenario: Identity without the credential eyebrow
- **WHEN** a visitor opens the public profile at 1440px or 390px
- **THEN** the name and identity block align with the avatar without a CREDENCIAL DEVSPROJECT eyebrow, while all other profile content and the single-line level-five chip remain intact
