## MODIFIED Requirements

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
