# frontend/visual-identity Specification

## Purpose

Keep the interface faithful to the approved redesign by defining one canonical set of design tokens, the typography, and the styling of shared controls, and by guarding them with an automated check.

## Requirements

### Requirement: Canonical design tokens
The frontend SHALL declare its colors, radii, borders, shadows, page grid and fonts in a single canonical token source whose values match the approved canvas: navy ink `#021238`, primary blue `#0261FE`, link blue `#0A4DE8`, cream page `#FDF3E5` with a faint navy grid, white surfaces outlined in 1.5px navy, and rounded corners. It SHALL also declare the concept's pastels (`#FED3DF`, `#D6E5FB`, `#F0F7C9`, `#E1F5E4`, `#FDE7D0`, `#D8F1E8`), the accent lime `#C8FB10`, the destructive red `#B42318`, and two solid navy shadows of 3px and 6px. Semantic roles used by components (background, foreground, card, primary, secondary, muted, accent, destructive, danger, success, border, input, ring, radius, shadows) SHALL resolve to these tokens. Text on a pastel SHALL use navy or a paired ink tone with at least 4.5:1 contrast. The Pixel Notebook tokens and their legacy aliases SHALL NOT remain.

#### Scenario: Component consumes a semantic role
- **WHEN** a component styles itself with the primary, border or background role
- **THEN** it renders with the canvas blue, the navy outline or the cream grid page respectively

#### Scenario: Legacy token remains
- **WHEN** any stylesheet or component still declares or references a `--pn-*` token, a `--color-primary-<n>` alias, `--font-pixel` or the `font-pixel` class
- **THEN** the design-token check fails and names the file

#### Scenario: Canonical value drifts
- **WHEN** a canonical token's value differs from the approved value
- **THEN** the design-token check fails and names the token

#### Scenario: Hand-written solid shadow
- **WHEN** a component writes its own solid offset shadow instead of using the 3px or 6px shadow token
- **THEN** the design-token check fails and names the file and line

### Requirement: Typography
All interface text SHALL use Figtree, with display headings in heavy weights and tight negative tracking. Caveat SHALL be used only for decorative handwritten accents and never for body text, labels or controls. Monospace SHALL be used only for machine content such as URLs or bulk-load syntax, never for labels. Both fonts SHALL be self-hosted by the application with a system sans-serif fallback, so no text stays invisible while fonts load.

#### Scenario: Page renders headings and body
- **WHEN** any page renders
- **THEN** headings and body text use Figtree and no element uses Press Start 2P or a serif display face

#### Scenario: Font fails to load
- **WHEN** the web font cannot be loaded
- **THEN** text remains visible in the system sans-serif fallback

#### Scenario: Monospace label
- **WHEN** a component styles an uppercase or letter-spaced label with the monospace font
- **THEN** the design-token check fails and names the file and line

### Requirement: Light theme only
The interface SHALL render in the light theme regardless of the operating system's color-scheme preference.

#### Scenario: Device prefers dark mode
- **WHEN** a user's device requests a dark color scheme
- **THEN** the interface still renders the cream page, navy ink and white surfaces

### Requirement: Shared control styling
Buttons, chips, text fields, inputs, form options, breadcrumbs, titles, ratings and state panels provided by the shared component library SHALL follow the concept: the primary button is solid blue with white text, secondary buttons are white with a navy outline, destructive buttons use the destructive red with white text, chips are rounded pastel labels, fields are white with a navy or warm outline, form options are rounded white pills with a navy outline, the breadcrumb is a white bar with a navy outline led by a decorative map icon, page titles may combine a navy lead and a blue accent ending in a decorative orange dot, and star ratings are gold with a navy outline. Corners SHALL be rounded. Every control shows a visible focus ring in the ring role. Interactive controls SHALL have a touch target of at least 44 by 44 CSS pixels.

#### Scenario: Primary action
- **WHEN** a view renders a primary button
- **THEN** it is solid blue with white text and meets WCAG AA contrast

#### Scenario: Secondary and destructive actions
- **WHEN** a view renders an outline or destructive button
- **THEN** the outline button is white with a navy border and the destructive one uses the destructive red with white text at 4.5:1 or more

#### Scenario: Keyboard focus on a control
- **WHEN** a keyboard user focuses any shared control
- **THEN** a visible focus ring appears that is distinguishable from the control's resting border

#### Scenario: Two-tone title
- **WHEN** a page renders the shared title with a lead and an accent
- **THEN** the accessible name is the lead and accent text, and the orange dot is hidden from assistive technology

#### Scenario: Square corners
- **WHEN** a component uses `rounded-none`
- **THEN** the design-token check fails and names the file and line

### Requirement: Documented visual system
The frontend's design documentation SHALL describe the current token set, typography, control styling, header and bottom bar, and SHALL NOT instruct contributors to apply the Pixel Notebook system.

#### Scenario: Contributor reads the design documentation
- **WHEN** a contributor or agent reads the frontend design documentation
- **THEN** it describes the redesigned system and names the canonical token source

### Requirement: Shared content container
Page content SHALL use one shared container that aligns with the header: up to 1312px of content inside 64px side margins on wide screens, 40px margins from 1024px, and 16px margins on phones, without horizontal scrolling.

#### Scenario: Wide desktop
- **WHEN** a page renders at 1440px wide
- **THEN** its content starts and ends 64px from the viewport edges, aligned with the header

#### Scenario: Phone
- **WHEN** a page renders at 390px wide
- **THEN** its content keeps 16px side margins and nothing overflows horizontally

#### Scenario: Old narrow width returns
- **WHEN** a component sets the former 1180px content width
- **THEN** the design-token check fails and names the file and line

### Requirement: Compact discovery hero illustrations
The Experiencias and Clasificados landing pages SHALL display their existing concept hero illustrations on mobile without covering text or interactive controls. Each mobile illustration SHALL occupy at most 112px of vertical space, and each page's search SHALL remain visible in a 390x844 viewport. Desktop hero presentation SHALL remain available.

#### Scenario: Mobile visitor explores either landing page
- **WHEN** a visitor views either landing page at 390x844 in a populated, empty or error state
- **THEN** the appropriate hero cat is visible, search remains reachable without scrolling, and the page has no horizontal overflow

### Requirement: Balanced shared server-error artwork
Shared server-error cards SHALL give their cat illustration greater visual prominence than the previous 128px square, preserve readable text at desktop and mobile sizes, and retain the caller's recovery action. Permission and preview errors SHALL retain their distinct icons.

#### Scenario: Experiences cannot load
- **WHEN** the Experiencias overview fails at 1440x900 or 390x844
- **THEN** the cat is visibly larger, the error text and retry do not overlap it, and retry refetches the overview

#### Scenario: Another screen uses the shared error
- **WHEN** Clasificados or a subject page displays a server error
- **THEN** the illustration fits its card without horizontal overflow and the supplied retry action remains functional

### Requirement: Stable classified filter alignment
Classified filter rows SHALL align labels and controls across columns and align the submit action with the controls. Loading catalog hints SHALL NOT move the controls, submit action or following content when the catalog becomes ready. Error feedback and its retry SHALL remain readable and operable. Mobile expanded filters SHALL preserve the same ordering and usable spacing.

#### Scenario: Faculty catalog finishes loading
- **WHEN** the faculty catalog transitions from loading to ready on desktop or in expanded mobile filters
- **THEN** the Facultad, Intención and Precio máximo controls and Aplicar filtros keep their positions

#### Scenario: Catalog fails in the tutoring view
- **WHEN** either catalog fails with URL-selected filters
- **THEN** the labels and control tops remain aligned, retry is accessible, and selections and filter submission are preserved
