## ADDED Requirements

### Requirement: Listing hero and filter bar
The Clasificados listing SHALL open with a hero holding its title, «Publicar algo», «Ver mis publicaciones» and the notice search, which applies together with the active filters. A single bar SHALL hold the Todo, Compra y venta and Tutorías views, category chips outside Tutorías, intent chips in Tutorías, and the list order. Choosing a chip SHALL change only that filter in the URL, keep the other active filters and restart pagination.

#### Scenario: Pick a category chip
- **WHEN** a visitor on `/clasificados?tab=items&q=libro&offset=24` chooses «Calculadoras»
- **THEN** the URL becomes `/clasificados?tab=items&q=libro&category=CALCULATORS`

#### Scenario: Search from the hero
- **WHEN** a visitor types in the hero search and presses «Buscar»
- **THEN** the listing applies the search together with the active filters

### Requirement: Listing cards without ratings
Cards SHALL show the notice intent as a chip and its publication time from the notice data. Tutoring cards SHALL show the author, materias, price, modality and schedule when supplied, and SHALL NOT show ratings, review counts or a contact channel.

#### Scenario: Browse tutoring
- **WHEN** a visitor opens Tutorías
- **THEN** tutor cards show who publishes, the materias and the modality, with no stars or review counts

### Requirement: Listing guidance per view
Todo and Compra y venta SHALL show the safety panel and Tutorías SHALL show how tutoring works. On phones, the filters other than search and chips SHALL stay collapsed until opened or until one of them is active.

#### Scenario: Open Tutorías on a phone
- **WHEN** a visitor opens Tutorías at 390px without active filters
- **THEN** the list follows the chips directly and «Filtros» opens the remaining filters
