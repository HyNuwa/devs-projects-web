## ADDED Requirements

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
