## ADDED Requirements

### Requirement: Discover publications by shared tags
Public listing cards and detail pages SHALL show each tag as a chip linking to the corresponding listing filtered by that tag. Preserve the tag as a URL-backed filter alongside existing filters. Shared search SHALL match tags by their folded keys. Suggestions SHALL rank matching public tags by actual usage with a short limit and never identify users. Hidden or removed items SHALL contribute no public tags.

#### Scenario: Open a tag landing
- **WHEN** a visitor follows a tag chip
- **THEN** the listing opens with the tag filter applied and can be shared by URL

#### Scenario: A tagged item is moderated
- **WHEN** the only public item carrying a tag is hidden or removed
- **THEN** this tag no longer appears in public results or suggestions

## MODIFIED Requirements

### Requirement: Listing guidance per view
Todo and Compra y venta SHALL show the safety panel and Tutorías SHALL show how tutoring works. The additional filters SHALL be collapsed by default at all widths, with «Mostrar filtros» and «Ocultar filtros». A listing with active URL filters MAY open the panel automatically. Tutorías SHALL offer searchable Etiqueta, Facultad and Materia inputs with short lists rather than catalog dropdowns. Todo and Compra y venta SHALL omit the Facultad and Etiqueta controls and the Electrónica category chip without disabling shared URLs or hiding existing Electrónica notices from Todas.

#### Scenario: Open Clasificados with no active filters
- **WHEN** a visitor opens Clasificados without active filters
- **THEN** the list follows the chips and «Mostrar filtros» opens the additional filters
