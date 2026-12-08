## MODIFIED Requirements

### Requirement: Account affordance
The header SHALL show `Iniciar sesión` (desktop) or `Ingresar` (mobile) to signed-out visitors, and an avatar pill with the user's display name (or username) to signed-in users. The avatar pill SHALL open an account menu listing, in order: Mochila (`/mi-espacio/mochila`), Mi perfil (`/usuarios/<username>`), Tu progreso (`/mi-espacio/progreso`), Mis aportes (`/mi-espacio/aportes`), Configuración (`/mi-espacio/configuracion`), Moderación (`/admin`, only for moderators, admins and superadmins) and Cerrar sesión. Above the entries the menu SHALL show the account's name, username, level and contribution/review counters from existing authenticated APIs. Unavailable summary data SHALL be omitted rather than replaced with invented zeroes. No Novedades entry SHALL appear.

#### Scenario: Signed-out visitor
- **WHEN** no user is signed in
- **THEN** the header shows the sign-in link to `/auth/login` and no avatar pill

#### Scenario: Student opens the account menu
- **WHEN** a signed-in user with role USER opens the avatar pill
- **THEN** the menu lists Mochila, Mi perfil, Tu progreso, Mis aportes, Configuración and Cerrar sesión, and does not list Moderación

#### Scenario: Moderator opens the account menu
- **WHEN** a signed-in user with role MODERATOR, ADMIN or SUPERADMIN opens the avatar pill
- **THEN** the menu also lists Moderación, linking to `/admin`

#### Scenario: User signs out from the menu
- **WHEN** a user activates Cerrar sesión
- **THEN** the session ends, the menu closes and the header shows the signed-out affordance

#### Scenario: User has no avatar image
- **WHEN** the signed-in user has no avatar image
- **THEN** the pill shows one of the default cat avatars, and the same user always gets the same one

#### Scenario: Summary read fails
- **WHEN** the student opens the menu and summary APIs are unavailable
- **THEN** navigation still works, unavailable counters are omitted and no level or zero contributions are invented
