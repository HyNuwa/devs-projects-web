## MODIFIED Requirements

### Requirement: Account affordance
The header SHALL show `Iniciar sesión` (desktop) or `Ingresar` (mobile) to signed-out visitors, and an avatar pill with the user's display name (or username) to signed-in users. The avatar pill SHALL open an account menu listing, in order: Mi perfil (`/profile/me`), Tu progreso (`/mi-espacio/progreso`), Mis envíos (the submissions section of `/profile/me`), Moderación (`/admin`, only for moderators, admins and superadmins) and Cerrar sesión.

#### Scenario: Signed-out visitor
- **WHEN** no user is signed in
- **THEN** the header shows the sign-in link to `/auth/login` and no avatar pill

#### Scenario: Student opens the account menu
- **WHEN** a signed-in user with role USER opens the avatar pill
- **THEN** the menu lists Mi perfil, Tu progreso, Mis envíos and Cerrar sesión, and does not list Moderación

#### Scenario: Moderator opens the account menu
- **WHEN** a signed-in user with role MODERATOR, ADMIN or SUPERADMIN opens the avatar pill
- **THEN** the menu also lists Moderación, linking to `/admin`

#### Scenario: User signs out from the menu
- **WHEN** a user activates Cerrar sesión
- **THEN** the session ends, the menu closes and the header shows the signed-out affordance

#### Scenario: User has no avatar image
- **WHEN** the signed-in user has no avatar image
- **THEN** the pill shows one of the default cat avatars, and the same user always gets the same one

### Requirement: Minimal footer
Pages with the full shell SHALL end with the concept's footer: a blue band opened by a decorative wave, showing the DevsProject brand, a one-line description of the community, links to the primary destinations, `Subir material` and `Normas`, and the copyright year. Text and focus indicators on the band SHALL meet WCAG AA contrast, every footer link SHALL have a 44px target, and any handwritten phrase SHALL be decorative only. The footer SHALL NOT show community counters or calls to action without a destination, and SHALL NOT link to legacy routes (Foro, Profesores, Ranking, Materiales, Finales as separate destinations).

#### Scenario: Footer content
- **WHEN** a page with the full shell renders
- **THEN** the footer links only to the brand home, Inicio, Materias, Experiencias, Eventos, Clasificados, Subir material and Normas (`/normas`), shows the description and the year, and contains no Foro link

#### Scenario: Footer style
- **WHEN** a page with the full shell renders
- **THEN** the footer is a blue band with white text under a wave drawn as decoration hidden from assistive technology

#### Scenario: Access screens
- **WHEN** a visitor opens any `/auth/**` route
- **THEN** no footer is rendered
