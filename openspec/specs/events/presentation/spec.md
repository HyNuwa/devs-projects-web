# events/presentation Specification

## Purpose
TBD - created by archiving change eventos-concept-parity. Update Purpose after archive.

## Requirements

### Requirement: Responsive event discovery composition
The event listing and month calendar SHALL use the owned campus illustration on desktop and in a compact mobile hero. Lista and Mes SHALL link to the existing routes with the current filters. The listing SHALL group real entries by Jujuy week or month, show cover date badges and an interest affordance, and provide compact mobile entries and a floating create link.

#### Scenario: Browse on mobile
- **WHEN** a visitor opens the listing at 390px
- **THEN** the campus illustration, Lista/Mes control, compact entries and create action are available without horizontal page overflow
- **AND** the featured cover uses a compact composition and the fixed create action has a reserved lane above the BottomBar, outside the scrolling content

#### Scenario: Select a calendar day
- **WHEN** the visitor selects a day of the displayed month
- **THEN** the selected-day panel shows only that day's real entries, or an honest empty state
- **AND** existing entry links retain their selected fecha and month navigation retains filters

### Requirement: Responsive event detail composition
The ficha SHALL contain the flyer over a blurred copy without cropping its information, an organizer card and tiles drawn only from returned data. On mobile the flyer SHALL use the available screen width and date/actions SHALL precede the description, with a sticky action area. Inscribirme SHALL remain available for an upcoming event with a registration link.

#### Scenario: Interest remains private
- **WHEN** any viewer opens the ficha
- **THEN** only the interest count and that viewer's existing permitted actions are exposed, never the identities of interested accounts

#### Scenario: No coordinates available
- **WHEN** the event only has a place name
- **THEN** a clean location tile is shown instead of an invented drawn map

#### Scenario: Read the desktop event facts
- **WHEN** a visitor opens the desktop ficha
- **THEN** its action card includes the real place, faculty and university, its three data tiles share a balanced row, and date and time occupy separate lines without a leading separator

#### Scenario: Scroll the mobile ficha
- **WHEN** a visitor reads the top, middle or bottom of the ficha at 390x844
- **THEN** its scrolling content ends above the sticky actions, which remain above the BottomBar and its raised upload control

### Requirement: Friendly accessible publishing controls
The event form SHALL use rounded white option cards, owned cat tips and enhanced date/time controls while retaining native input fallback, labels, validation and date semantics.

#### Scenario: Read and edit a selected date
- **WHEN** a date and time have been selected
- **THEN** each field presents a readable date including its year or a 24-hour time and one icon
- **AND** each field remains a single labeled native input with keyboard editing and its original error descriptions, without a separate picker button

#### Scenario: Native picker enhancement unavailable
- **WHEN** the browser cannot open a native picker programmatically
- **THEN** the labeled date/time input remains focusable and editable, and all existing validation remains applicable

### Requirement: Faculty selection matches event fields
The event faculty selector SHALL use the source-owned field/select presentation: white surface, navy border, rounded corners, a custom chevron and visible focus. It SHALL preserve its accessible label, validation messages, selected value, keyboard behavior, and faculty-loading retry path, with a minimum 44px touch target.

#### Scenario: Choose a faculty
- **WHEN** an author chooses a faculty while creating or editing an event
- **THEN** the styled selector updates the same form value and preserves validation and submission behavior
