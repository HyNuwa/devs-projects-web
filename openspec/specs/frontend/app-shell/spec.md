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
