# academic-resources/discovery Specification

## Purpose

Enable students to find materias and compare relevant academic resources quickly while preserving enough academic context to make an informed choice.

## Requirements

### Requirement: Grouped discovery suggestions
The system SHALL provide bounded, accent-insensitive search suggestions grouped into matching materias first and matching academic resources second, with each result visibly identified by kind and every displayed item matching the current query.

#### Scenario: Query matches materias and resources
- **WHEN** a user enters a non-empty discovery query that matches both materias and resources
- **THEN** the system presents the materia group before the resource group and labels each group unambiguously

#### Scenario: Query has no matches
- **WHEN** a user enters a query with no matching materia or resource
- **THEN** the system presents a clear no-results message and preserves the query for revision

### Requirement: Materia-scoped search
The materia page SHALL provide a search control scoped to that materia's materials, with the active query represented in the URL.

#### Scenario: User searches within a materia
- **WHEN** a user enters a query on a materia page
- **THEN** only approved public resources belonging to that materia are searched and the interface identifies the active scope

#### Scenario: Scoped query is shared
- **WHEN** another user opens the URL of a materia-scoped search
- **THEN** the same materia, resource type when present, and query are restored

#### Scenario: Materials search fails
- **WHEN** the materia's materials request fails
- **THEN** the results panel explains the failure instead of reporting no results
- **AND** the user can retry the request for the same materia and query without reloading the page

#### Scenario: Materials search succeeds without matches
- **WHEN** the materia-scoped search succeeds with no matching materials
- **THEN** the results panel reports no matches and preserves the query

### Requirement: Homepage discovery entry
The homepage SHALL prioritize an outcome-oriented promise and the primary discovery input before community or contribution content.

#### Scenario: First visit without a query
- **WHEN** a user opens the homepage
- **THEN** the primary search control and shortcuts for Parciales, Finales, Apuntes, Resúmenes and Experiencias are available before supporting community sections

### Requirement: Comparison-first search results
The system SHALL provide a public `/buscar` experience that presents matching materias above compact resource comparison rows.

#### Scenario: Search returns a strong materia match
- **WHEN** a query strongly matches a materia
- **THEN** the page uses that materia's name, facultad and code as its primary heading context, omits the generic discovery hero and duplicate materia card, and provides an obvious action to search across all materias

#### Scenario: Search is not resolved to one materia
- **WHEN** a query has no single strong materia match
- **THEN** the results retain a concise generic discovery heading and present matching materias before resources

#### Scenario: Resource row is rendered
- **WHEN** a matching resource appears in results
- **THEN** its row exposes title, resource type, materia, known ciclo lectivo, professor and turno, helpfulness count, star aggregate, and an open-preview action without navigating to a standalone file page

#### Scenario: Optional academic context is missing
- **WHEN** a result lacks ciclo lectivo, professor, or turno
- **THEN** the missing value is shown as `No informado` and is not inferred from other records

### Requirement: Materia context names its facultad
Wherever a materia's academic context is presented, the system SHALL name the materia's facultad by its short name and universidad together with each carrera that includes it, with the año and cuatrimestre it has there, in a stable order by carrera name. It SHALL NOT name plans.

#### Scenario: Materia page header
- **WHEN** a user opens a materia page
- **THEN** each placement reads like «FI (UNJU) · Ingeniería Informática · Año 2 · Cuatrimestre 1»

#### Scenario: Materia in several plans
- **WHEN** a materia belongs to two carreras
- **THEN** the page shows one placement per carrera, ordered by carrera name

### Requirement: Filterable and shareable result state
The results experience SHALL support filters for facultad, resource type, materia, ciclo lectivo, and professor, and SHALL encode the active query, filters, and supported sort selection in the URL. The facultad filter SHALL start at the viewer's ubicación (see academic-structure/browsing) and offer «en todas».

#### Scenario: User applies filters
- **WHEN** a user applies one or more filters
- **THEN** active filters remain visible, the result set updates, and reloading or sharing the URL restores the same state

#### Scenario: User filters on a narrow viewport
- **WHEN** a user opens filters on a mobile viewport
- **THEN** the system uses a keyboard-operable drawer or bottom sheet that preserves visible labels and focus management

#### Scenario: Search limited to a facultad
- **WHEN** a user filters by FI-UNJU
- **THEN** only resources of FI-UNJU materias are listed, and the URL keeps the facultad

### Requirement: Deterministic default ordering
The default resource ordering SHALL evaluate textual relevance first, followed by academic-context completeness, recency, helpfulness, and a stable identifier tie-breaker.

#### Scenario: Resources have different trust and context signals
- **WHEN** multiple resources have comparable textual relevance
- **THEN** the system orders them using the documented completeness, recency, helpfulness, and stable tie-breaking precedence while keeping star ratings visible for comparison without allowing a small rating sample to override that precedence

### Requirement: Public and resilient discovery
Searching, filtering, reading result metadata, opening previews, and downloading public resources SHALL NOT require authentication.

#### Scenario: Anonymous user searches
- **WHEN** an unauthenticated user searches for resources
- **THEN** the system returns the same public discovery data available to an authenticated user, excluding viewer-specific mutation state

#### Scenario: Discovery request fails
- **WHEN** a discovery request fails
- **THEN** the interface preserves the query and filters, explains the failure in plain language, and offers a retry action

#### Scenario: Filters produce no resources
- **WHEN** a valid query and filter combination returns no resources
- **THEN** the interface presents an empty state with actions to remove filters or revise the query

### Requirement: Portada composition from the concept
The Portada SHALL follow the concept's order: hero, «Recursos recientes» with the community card, «Próximamente», «Experiencias de estudiantes», «Entre estudiantes», «Tutorías entre estudiantes» and the community band before the footer. Every block SHALL show only real public records from the API and SHALL either be hidden or show an empty state when there are none.

#### Scenario: Recent resources
- **WHEN** a visitor opens the Portada and public resources exist
- **THEN** the 4 most recent appear as cards with type, title, materia, known year, professor and file type, helpful count and «Ver recurso», which opens the resource preview

#### Scenario: Classifieds filter chips
- **WHEN** a visitor selects «Vendo», «Busco», «Libros», «Tecnología» or «Otros» in «Entre estudiantes»
- **THEN** the row shows the latest public avisos with that intent or category, or says there are none, and the publish card stays

#### Scenario: Block without records
- **WHEN** there are no published experiencias or tutoría avisos
- **THEN** that section is not shown

### Requirement: Portada counts and tutoring cards
The Portada community band SHALL show only counts the API provides and SHALL NOT estimate, round up or invent a count. Tutoring cards on the Portada SHALL NOT show stars, ratings or review counts.

#### Scenario: Count not available
- **WHEN** a count of the community band fails or is zero
- **THEN** the band leaves that count out, and is not shown when no count remains

### Requirement: Materia page composition from the concept
The materia page SHALL open with the breadcrumb bar, the code and placement of the materia, its two-tone name, «Escribir reseña» and «Subir material». It SHALL show one tile per material type with the number of public materials of that type, the materials as cards with type, title, ciclo, profesor, format and «Ver», and a side column with the figures, the cátedra and the write card. It SHALL NOT show plan selectors.

#### Scenario: Visitor opens a materia
- **WHEN** a visitor opens `/materias/<código>` at 1440px
- **THEN** the type tiles show their counts, the materials show as cards in two columns and the side column shows the figures, the cátedra and the write card

#### Scenario: Visitor opens a materia on a phone
- **WHEN** a visitor opens `/materias/<código>` at 390px wide
- **THEN** the figures follow the header, the tiles scroll in one row, the cards stack in one column and nothing overflows

### Requirement: Type tiles filter the materia list
Choosing a type tile SHALL set `resourceType` in the URL, keep the query and the carrera, and list only materials of that type. Choosing the active tile again SHALL remove the filter.

#### Scenario: Filter by parciales
- **WHEN** a visitor on `/materias/IP-01?q=recursividad` chooses «Parciales»
- **THEN** the URL becomes `/materias/IP-01?q=recursividad&resourceType=PARCIAL` and the list shows only parciales
