## ADDED Requirements

### Requirement: Responsive event discovery composition
The event listing and month calendar SHALL use the owned campus illustration on desktop and in a compact mobile hero. Lista and Mes SHALL link to the existing routes with the current filters. The listing SHALL group real entries by Jujuy week or month, show cover date badges and an interest affordance, and provide compact mobile entries and a floating create link.

#### Scenario: Browse on mobile
- **WHEN** a visitor opens the listing at 390px
- **THEN** the campus illustration, Lista/Mes control, compact entries and create action are available without horizontal page overflow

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

### Requirement: Friendly accessible publishing controls
The event form SHALL use rounded white option cards, owned cat tips and enhanced date/time controls while retaining native input fallback, labels, validation and date semantics.

#### Scenario: Native picker enhancement unavailable
- **WHEN** the browser cannot open a native picker programmatically
- **THEN** the labeled date/time input remains focusable and editable, and all existing validation remains applicable
