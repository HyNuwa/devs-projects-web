## ADDED Requirements

### Requirement: Concept composition of grouped search
The public search SHALL follow the Buscar and MovilBuscar composition: a prominent compact search field, result-group navigation, matching materias before compact materials, query-term highlighting and a supporting column on desktop that stacks on mobile. All rows and counts SHALL come from public API records. Known academic context and explicit missing-data labels SHALL remain available without metadata tables. Existing query, filters, faculty scope, sort, preview and retry behavior SHALL be preserved.

#### Scenario: Desktop and mobile groups
- **WHEN** a visitor searches at 1440px or 390px wide
- **THEN** the query, matching materias and compact resources appear without a large generic hero
- **AND** group controls switch the visible results without losing URL-backed search filters
- **AND** the layout does not overflow horizontally

#### Scenario: Related experiences
- **WHEN** matching materias have public reviews or final experiences
- **THEN** search shows a bounded group explicitly related to those materias, without helpfulness counters or an invented full-text result total
- **AND** failures of this optional group are disclosed with retry while materials remain available

#### Scenario: Honest public evidence
- **WHEN** search results render
- **THEN** no text claims that publication means moderation approval or academic correctness
- **AND** no synthetic records, plan selectors or unsupported related-query suggestions appear

### Requirement: Concept composition of resource preview
The existing resource popup SHALL follow DetalleRecurso and MovilRecurso with a rounded navy frame, document canvas, compact save/helpful/download actions, real author and context, and a community panel that becomes a rounded sheet on mobile. It SHALL preserve public access, preview failure recovery, download, reporting, corrections, management permissions, sign-in return paths, modal focus containment and focus restoration.

#### Scenario: Resource opens from search
- **WHEN** a visitor opens a material from search
- **THEN** the popup shows the actual file or its honest fallback and available author/context
- **AND** previous/next actions, when available, navigate only within the current result page and preserve query and filters
- **AND** closing restores focus to the selected result

#### Scenario: Small viewport and signed-out actions
- **WHEN** a signed-out visitor opens the popup at 390px
- **THEN** compact actions and community content are reachable without overlap or clipped text
- **AND** saving or marking helpful retains the current location when requesting sign-in
- **AND** controls have visible focus and at least 44px targets
