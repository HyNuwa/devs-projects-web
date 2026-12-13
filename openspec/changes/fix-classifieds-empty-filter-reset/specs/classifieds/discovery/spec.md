## ADDED Requirements

### Requirement: Empty listing filter reset

An empty public Clasificados listing SHALL offer «Quitar filtros» only when a notice filter is applied. The selected view, pagination, and unrelated URL parameters SHALL NOT count as filters. Clearing filters SHALL retain the selected view and return to the first page.

#### Scenario: Open empty Tutorías without filters

- **WHEN** Tutorías has no notices and no notice filter is applied
- **THEN** the empty listing does not offer «Quitar filtros»

#### Scenario: Clear filters from empty Tutorías

- **WHEN** a visitor clears filters from an empty filtered Tutorías listing
- **THEN** the listing removes the filters and any offset and stays on Tutorías
