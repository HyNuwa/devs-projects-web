## Purpose

Align existing academic experience screens with the owner’s concepts without changing community behavior, trust or privacy contracts.

## ADDED Requirements

### Requirement: Concept-aligned experience discovery
The existing experience routes SHALL use the owner's concept composition while preserving real-data-only discovery, URL filters, faculty scope and current routes.

#### Scenario: Landing context
- **WHEN** a visitor opens `/experiencias` with or without a session
- **THEN** the page uses the shared 1312px container, keeps the compact mobile hero, separates the handwritten note from the cat, and shows location as one context line
- **AND** career/year chips use published catalog data and no followed-subject row appears without followed subjects

#### Scenario: Subject experience summary
- **WHEN** published summary data is available
- **THEN** the subject title uses navy and blue, outcomes use API percentage segments or explicit counts when percentages are unavailable, and difficulty uses count columns
- **AND** desktop entries use two columns while mobile exposes compact metrics, accessible filter chips and a floating writing action

### Requirement: Concept-aligned experience publication
Review and final forms SHALL use rounded white choices, writing tips with the owned cat and desktop publication actions contained in the publication card, preserving validation, moderation, fixed publication anonymity and sticky mobile publication.

#### Scenario: Mobile writing
- **WHEN** a signed-in student opens either writing form at 390x844
- **THEN** the compact site header remains as required by the app-shell specification and the sticky publish action remains reachable

#### Scenario: Published entry
- **WHEN** a visitor reads a review or final
- **THEN** known facts appear as labelled data tiles in a rounded card, sharing and reporting appear under the narrative, and a pink writing invitation appears beside it on desktop
- **AND** no “Acciones” box, usefulness vote or professor score is introduced
