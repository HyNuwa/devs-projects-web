# frontend/app-shell Specification

## Purpose

Frame every page with the redesigned DevsProject shell: the header and primary menu, the account menu, the mobile header and bottom bar, the footer, and the reduced variants used on access and focus screens.

## Requirements

### Requirement: Primary menu destinations
The shell SHALL offer exactly the primary destinations that exist in the product, in this order: Inicio (`/`), Materias (`/universidades`), Experiencias (`/experiencias`), Eventos (`/eventos`) and Clasificados (`/clasificados`). Destinations without a working page SHALL NOT appear in the menu. The mobile bottom bar SHALL show Inicio · Materias · Subir · Experiencias · Clasificados and SHALL NOT gain Eventos.

#### Scenario: Visitor views the desktop header
- **WHEN** anyone views a page at the desktop breakpoint or wider
- **THEN** the header shows the DevsProject logo linking to `/`, the menu Inicio · Materias · Experiencias · Eventos · Clasificados, a search control, the `Subir material` action and the viewer's ubicación (see academic-structure/browsing) in place of a fixed UNJU/FI mark

#### Scenario: Experiencias leads to the landing
- **WHEN** anyone activates Experiencias in the header, the bottom bar or the footer
- **THEN** the browser opens `/experiencias`

#### Scenario: Eventos leads to the listing
- **WHEN** anyone activates Eventos in the header
- **THEN** the browser opens `/eventos`, and Eventos is marked as the current destination on every `/eventos` page

#### Scenario: Clasificados leads to the listing
- **WHEN** anyone activates Clasificados from the header or bottom bar
- **THEN** the browser opens `/clasificados` and Clasificados is marked current on `/clasificados` pages

#### Scenario: Unbuilt destinations are hidden
- **WHEN** the header or bottom bar renders
- **THEN** no destination without a working page is shown, and the bottom bar shows no Eventos link

### Requirement: Current destination is identified
The shell SHALL mark at most one primary destination as current, using `aria-current="page"` and a visual cue that does not rely on color alone. When several destinations match a route, the most specific match SHALL win.

#### Scenario: Home
- **WHEN** the route is `/`
- **THEN** Inicio is the current destination

#### Scenario: Materias and resource hierarchy
- **WHEN** the route is `/universidades`, any nested `/universidades/...` route, `/materias/<codigo>` or `/materiales/<id>`
- **THEN** Materias is the current destination

#### Scenario: Experiences
- **WHEN** the route is `/experiencias`, under `/experiencias/...`, under `/resenas`, under `/finales`, or is `/materias/<codigo>/resenar` or `/materias/<codigo>/final`
- **THEN** Experiencias is the current destination, not Materias

#### Scenario: Upload
- **WHEN** the route is `/materiales/nuevo`
- **THEN** the bottom bar's Subir item is current and no desktop menu link is current

#### Scenario: Route outside the menu
- **WHEN** the route is `/buscar`, under `/profile`, `/admin`, `/foro`, `/profesores` or `/ranking`
- **THEN** no primary destination is marked current

### Requirement: Search entry point
The shell SHALL expose a labelled search control on every shell variant that shows the full header, and activating it SHALL navigate to `/buscar`.

#### Scenario: User activates search
- **WHEN** a user activates the search control in the desktop or mobile header
- **THEN** the browser navigates to `/buscar`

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

### Requirement: Keyboard-operable account menu
The account menu SHALL open from the keyboard, move focus into its items, support arrow-key navigation on desktop, close on Escape, and return focus to the avatar pill when it closes. On narrow viewports it SHALL open as a bottom sheet with a labelled title and a close control.

#### Scenario: Desktop keyboard use
- **WHEN** a keyboard user focuses the avatar pill and presses Enter
- **THEN** the menu opens with focus on its first item, arrow keys move between items, and Escape closes it and returns focus to the pill

#### Scenario: Mobile bottom sheet
- **WHEN** a user opens the account menu below the desktop breakpoint
- **THEN** it appears as a bottom sheet with the same items, traps focus while open, and returns focus to the pill when closed

### Requirement: Mobile header and bottom bar
Below the desktop breakpoint (1024px) the shell SHALL replace the desktop header with a compact header (logo, ubicación, search control, account affordance) and SHALL show a bottom bar fixed to the viewport with Inicio · Materias · Subir · Experiencias. The compact header SHALL show at least the ubicación's facultad short name. Subir SHALL link to `/materiales/nuevo` and be visually emphasized. The bar SHALL respect the device's bottom safe area, and page content SHALL NOT be hidden behind it. The shell SHALL NOT offer a separate hamburger menu.

#### Scenario: Narrow viewport
- **WHEN** a user views a page at 390px wide
- **THEN** the compact header with the ubicación and the bottom bar are visible, the desktop menu links are not, there is no hamburger control, and nothing overflows horizontally

#### Scenario: Scrolling to the end of a page
- **WHEN** a user scrolls to the bottom of a page on a narrow viewport
- **THEN** the last content and the footer are fully visible above the bottom bar

#### Scenario: Desktop viewport
- **WHEN** a user views a page at 1024px wide or more
- **THEN** the bottom bar is not rendered visibly and the desktop header is shown

#### Scenario: Materia with long titles on a narrow viewport
- **WHEN** a user opens a materia page at 390px wide whose «Más útiles este cuatrimestre» list has titles longer than the screen
- **THEN** the titles end in an ellipsis and no part of the page is wider than the screen

### Requirement: Shell variants for access and focus screens
Access routes (`/auth/**`) SHALL use a reduced header with the logo and a single link to the complementary access action (`Crear cuenta` on sign-in screens, `Ingresar` on registration), with no primary menu, bottom bar or footer. Focus screens (`/materiales/nuevo`, `/materias/<codigo>/resenar`, `/materias/<codigo>/final`, `/experiencias/escribir`) SHALL keep the header but SHALL NOT show the bottom bar.

#### Scenario: Sign-in screen
- **WHEN** a visitor opens `/auth/login`
- **THEN** the page shows the reduced header with a `Crear cuenta` link and no primary menu, bottom bar or footer

#### Scenario: Registration screen
- **WHEN** a visitor opens `/auth/register`
- **THEN** the reduced header offers `Ingresar` instead of `Crear cuenta`

#### Scenario: Writing a reseña on mobile
- **WHEN** a user opens `/materias/<codigo>/resenar` at 390px wide
- **THEN** the compact header is shown and the bottom bar is not

#### Scenario: Choosing what to write on mobile
- **WHEN** a user opens `/experiencias/escribir` at 390px wide
- **THEN** the compact header is shown and the bottom bar is not

### Requirement: Minimal footer
Pages with the full shell SHALL end with the concept's footer: a blue band opened by a decorative wave, showing the DevsProject brand, a one-line description of the community, links to the primary destinations, `Subir material`, `Normas` and `Preguntas frecuentes`, and the copyright year. Text and focus indicators on the band SHALL meet WCAG AA contrast, every footer link SHALL have a 44px target, and any handwritten phrase SHALL be decorative only. The footer SHALL NOT show community counters or calls to action without a destination, and SHALL NOT link to legacy routes (Foro, Profesores, Ranking, Materiales, Finales as separate destinations).

#### Scenario: Footer content
- **WHEN** a page with the full shell renders
- **THEN** the footer links only to the brand home, Inicio, Materias, Experiencias, Eventos, Clasificados, Subir material, Normas (`/normas`) and Preguntas frecuentes (`/ayuda/preguntas-frecuentes`), shows the description and the year, and contains no Foro link

#### Scenario: Footer style
- **WHEN** a page with the full shell renders
- **THEN** the footer is a blue band with white text under a wave drawn as decoration hidden from assistive technology

#### Scenario: Access screens
- **WHEN** a visitor opens any `/auth/**` route
- **THEN** no footer is rendered

### Requirement: Skip link
Every shell variant SHALL provide a skip link as the first focusable element that moves focus to the main content.

#### Scenario: Keyboard user skips navigation
- **WHEN** a keyboard user presses Tab once on any page and activates the revealed link
- **THEN** focus moves to the main content region

### Requirement: Discontinued forum is removed
The application SHALL NOT provide forum pages, links, demo categories, threads, counters, or a replacement Lemmy integration. Events, Classifieds, Experiences and academic-resource comments SHALL remain available.

#### Scenario: Old forum URL
- **WHEN** a visitor requests `/foro` or a former category/thread URL
- **THEN** the application returns its standard not-found response, with no forum demo or replacement service

#### Scenario: Product surfaces
- **WHEN** a visitor browses the application
- **THEN** there are no forum calls to action or fake forum activity, and the supported community features are unchanged

### Requirement: Illustrated access composition
Sign-in and registration SHALL use the concept's benefit hero, cat illustration and outlined form card, responsive at 1440px and 390px. Password inputs SHALL offer labelled show/hide controls without submitting or changing their values. Registration SHALL show the current password requirements and truthful next-step guidance. Existing validation, messages, payloads, rate-limit feedback, account restrictions and safe return destinations SHALL remain intact. No unsupported social provider or fictional statistic SHALL be shown. Access routes SHALL retain their reduced header and no bottom bar or footer.

#### Scenario: Visitor reveals a password
- **WHEN** a visitor toggles password visibility on sign-in, registration or reset
- **THEN** the input switches between concealed and visible text, retains its value, announces its pressed state and does not submit

#### Scenario: Registration and return path
- **WHEN** a visitor registers from a subject-scoped contribution
- **THEN** the existing form validation and destination are preserved, and the requirements describe the actual password rules without adding a new mandatory wizard

### Requirement: Illustrated account recovery
Email verification and password recovery/reset SHALL present their actual state with an illustration, a sentence-case title and a real next step, without inventing email addresses, resend operations or countdowns. Existing API behavior, generic recovery acknowledgement, error messages and return links SHALL remain intact.

#### Scenario: Missing reset token
- **WHEN** a visitor opens reset without a token
- **THEN** the illustrated invalid-link state offers a new recovery request while retaining the safe return destination

### Requirement: Illustrated actionable states
Shared empty states SHALL use the concept's appropriate cat for search, resources, experiences, classifieds, submissions or generic emptiness, explain the absence and offer a real next step. Shared errors SHALL use the unplugged cat, preserve caller-supplied retry behavior and alert semantics, and offer an existing destination when no retry exists. Connection feedback SHALL be readable in normal document flow without obscuring content or claiming unsaved data was saved.

#### Scenario: Retry an unsuccessful read
- **WHEN** a visitor activates a shared error state's supplied retry action
- **THEN** the caller's retry executes without an unrelated navigation or automatic page reload

#### Scenario: Empty result without a supplied action
- **WHEN** an empty state has no context-specific action
- **THEN** it still offers a working next step to browse materias

### Requirement: Illustrated not-found wayfinding
The not-found page SHALL show the map cat, the concept's two-tone heading, a labelled working search to `/buscar` and suggested links to real destinations. The full shell, responsive layout and visible keyboard focus SHALL be preserved.

#### Scenario: Search from an unknown route
- **WHEN** a visitor submits a search on the 404 page
- **THEN** its query is passed to `/buscar` and Materias, Experiencias, Clasificados and Inicio remain directly reachable

### Requirement: Contextual empty-state recovery
Empty states SHALL use primary blue actions appropriate to their real screen: materia browsing for a generic empty collection, uploading for an empty search, subject-scoped experience/resource creation, removing actual classifieds filters, and uploading from submissions. A compact context label SHALL be shown where useful; suggestion chips SHALL require actual suggestion data.

#### Scenario: Filtered classifieds has no matches
- **WHEN** a filtered classifieds request returns no results
- **THEN** the primary action removes the applied URL filters and a secondary publishing action remains available

### Requirement: Backed error recovery
The UI SHALL offer real retry/download actions for preview failures, a home action for role denial, sign-in for an expired session without clearing existing drafts, a new password-recovery request after reset-token expiry, and inline removal of an oversized rejected upload. An offline notice SHALL reserve space, respect mobile navigation and not erase entered form values. Unsupported resend-verification operations SHALL NOT be offered.

#### Scenario: Oversized upload is removed
- **WHEN** a visitor selects a file exceeding the actual upload limit and removes the rejected file
- **THEN** its inline error and identity disappear, no file is uploaded, and the rest of the form remains intact

#### Scenario: Session expires during a write
- **WHEN** an authenticated write is refused with 401
- **THEN** sign-in explains that the session expired, retains the safe return destination and leaves any existing draft storage untouched

### Requirement: Compact mobile destinations remain legible and touchable
The mobile bottom navigation SHALL retain Inicio, Materias, Subir, Experiencias and Clasificados in that order, with labels at least 12px and every target at least 44×44px. At 360–390px the labels SHALL remain separated without horizontal overflow, preserving the raised Subir action and visible keyboard focus.

#### Scenario: Narrow mobile navigation
- **WHEN** a page with the bottom navigation is viewed at 360px or 390px
- **THEN** all five destinations are legible, independently touchable and non-overlapping, including Experiencias and Clasificados
