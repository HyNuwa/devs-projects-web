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

#### Scenario: Compact filters and material rows
- **WHEN** a visitor changes a desktop material filter or sort selection
- **THEN** one compact row inside the materials card updates the URL immediately and resets pagination while preserving the other query/filter values
- **AND** material rows show a type icon, title/type chip, academic context, real helpful count and Ver action opening the existing preview
- **AND** known turno and star evidence remain available and unavailable page counts are not invented

#### Scenario: Matching materia context
- **WHEN** a public materia hub provides placement and resource count for a matching materia
- **THEN** its card presents the known year/cuatrimestre and real resource count, without plan selectors
- **AND** Ir a la materia links to its materia page

#### Scenario: Optional search groups
- **WHEN** grouped public search returns matching events or classifieds
- **THEN** their group controls and side cards are available using only those records
- **AND** absent groups and unsupported related-search suggestions are not fabricated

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

#### Scenario: Successful PDF is not labelled failed
- **WHEN** a PDF is visible and no failure has been detected or reported
- **THEN** the popup does not assert that its preview failed
- **AND** the manual escape hatch uses neutral action copy
- **WHEN** a preview load fails or the viewer explicitly reports a failed embed
- **THEN** the popup enters the existing failure fallback with download/recovery actions
