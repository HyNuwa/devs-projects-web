## Purpose

Let students find things and tutoring, save useful notices privately, and contact an author without exposing contact details to the public.

## Requirements

### Requirement: Discover publications by shared tags
Public listing cards and detail pages SHALL show each tag as a chip linking to the corresponding listing filtered by that tag. Preserve the tag as a URL-backed filter alongside existing filters. Shared search SHALL match tags by their folded keys. Suggestions SHALL rank matching public tags by actual usage with a short limit and never identify users. Hidden or removed items SHALL contribute no public tags.

#### Scenario: Open a tag landing
- **WHEN** a visitor follows a tag chip
- **THEN** the listing opens with the tag filter applied and can be shared by URL

#### Scenario: A tagged item is moderated
- **WHEN** the only public item carrying a tag is hidden or removed
- **THEN** this tag no longer appears in public results or suggestions

### Requirement: Discover available avisos
Clasificados SHALL provide Todo, Compra y venta and Tutorías views. The feed SHALL distinguish all four intents; product filters SHALL include category and intent, and tutoring filters SHALL include materia, modalidad, availability, price and intent. Public list, shared search and detail SHALL include only publicly available notices. Matching SHALL fold case and accents consistently and an empty normalized search SHALL NOT match every notice. A tutor offer SHALL show materias, modalidad, availability and price if supplied, but no opinion scores. Avisos SHALL show guidance about meeting safely and contacting directly, with no platform payments or reservations.

#### Scenario: Find a tutor
- **WHEN** a visitor selects Tutorías and filters by materia and modalidad
- **THEN** results contain only available notices matching the selection and the visitor can open the tutor ficha

#### Scenario: Find a notice in site search
- **WHEN** a visitor searches for an available notice by its title without accents
- **THEN** it appears in the Clasificados results, but unavailable notices do not

#### Scenario: Browse with a known faculty
- **WHEN** a viewer browses the feed without an explicit faculty filter
- **THEN** notices from faculties of their declared careers, or their device-selected faculty if they have no declared careers, appear first across pages without excluding other faculties

### Requirement: Save notices privately
A signed-in student SHALL be able to save and unsave an available aviso and filter their own saved notices. Saves SHALL NOT expose who saved a notice or reveal previously saved notices once they are unavailable.

#### Scenario: Saved item is paused
- **WHEN** a saved notice is paused by its author
- **THEN** it disappears from the viewer's public saved results

### Requirement: Reveal contact only on request
Contact values SHALL NOT be present in public HTML, search, listing, or detail payloads, even when those surfaces are requested by someone with a session. When a signed-in student chooses «Contactar» on a publicly available notice, a separate request SHALL reveal only the selected direct channel: WhatsApp, Telegram or email. A signed-out visitor SHALL be prompted to sign in and returned to the notice, and an unavailable notice SHALL NOT reveal contact through a stale URL or page.

#### Scenario: Visitor opens an aviso
- **WHEN** a signed-out visitor opens a public aviso and tries to contact its author
- **THEN** the notice and its rules are visible but no contact value is returned and the visitor is prompted to sign in

#### Scenario: Signed-in contact races unavailability
- **WHEN** a student activates «Contactar» after a previously loaded notice becomes unavailable
- **THEN** the request returns no contact value

### Requirement: Preserve URL-backed catalog filters
Clasificados SHALL initialize the faculty and tutoring subject filters from the current URL and preserve those selections until the visitor changes them, even when the catalogs load after the results.

#### Scenario: Reapply a shared filtered URL
- **WHEN** a visitor opens a Clasificados URL with a faculty or tutoring subject and applies the form without changing that filter
- **THEN** the applied URL retains the selected filter whether or not its catalog has loaded
- **AND** once a matching catalog entry arrives, the form shows its name as selected

#### Scenario: Restore filters from navigation history
- **WHEN** a visitor navigates back or forward between Clasificados URLs with different catalog filters
- **THEN** the form reflects the faculty and tutoring subject selections from the current URL

### Requirement: Recover unavailable filter catalogs
The faculty filter and the Tutorías subject filter SHALL distinguish loading, failure and ready states. A catalog failure SHALL offer an inline retry for that catalog without clearing active or entered filters.

#### Scenario: Retry a failed filter catalog
- **WHEN** a catalog request fails while browsing Clasificados
- **THEN** the affected field shows an error and can retry independently without clearing other input or dropping the active value for that field

#### Scenario: Clear an active filter during a catalog outage
- **WHEN** a visitor has an active filter and its catalog is unavailable
- **THEN** they can clear that filter without waiting for recovery or changing other filters

### Requirement: Load subjects for the tutoring filter only
The Clasificados listing SHALL request the subject catalog only when the Materia filter is shown.

#### Scenario: Enter Tutorías from another listing tab
- **WHEN** a visitor browses Todo or Compra y venta and then opens Tutorías
- **THEN** the listing does not request the subject catalog on the initial tab and loads it when the Materia filter appears

### Requirement: Recover a failed notice list
Clasificados SHALL offer a retry when the notice list request fails. Retrying SHALL keep the active URL and in-progress form edits, and SHALL refetch only the notice list. Reapplying unchanged filters after failure SHALL also refetch the list.

#### Scenario: Retry the failed notice list
- **WHEN** a notice list request fails and the visitor activates its retry action
- **THEN** the listing shows loading and requests the same results without resetting the filter form

#### Scenario: Reapply unchanged filters after failure
- **WHEN** a notice list request fails and the visitor applies the same filters
- **THEN** the listing makes a new request without requiring a URL change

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
Todo and Compra y venta SHALL show the safety panel and Tutorías SHALL show how tutoring works.

The additional filters SHALL be collapsed by default at all widths, with «Mostrar filtros» and «Ocultar filtros». A listing with active URL filters MAY open the panel automatically. Tutorías SHALL offer searchable Etiqueta, Facultad and Materia inputs with short lists rather than catalog dropdowns. Todo and Compra y venta SHALL omit the Facultad and Etiqueta controls and the Electrónica category chip without disabling shared URLs or hiding existing Electrónica notices from Todas.

#### Scenario: Open Clasificados with no active filters
- **WHEN** a visitor opens Clasificados without active filters
- **THEN** the list follows the chips and «Mostrar filtros» opens the additional filters

### Requirement: Aviso ficha by intent
The ficha of an item aviso SHALL show a breadcrumb to its category, its photos with thumbnails, its description, price, facts and publication time, who publishes with a link to their profile, and the safety advice. The ficha of a tutoring aviso SHALL show the author, title, facultad, modality, price, the materias with links to each materia, and the availability. Neither SHALL show ratings, review counts or a contact channel before the contact request.

#### Scenario: Open an item aviso
- **WHEN** a visitor opens a public aviso «Vendo» with two photos
- **THEN** the ficha shows the first photo, a button for each photo and the link to the seller's profile, and no contact channel

#### Scenario: Open a tutoring aviso with composed availability
- **WHEN** a visitor opens a tutoring aviso whose schedule is «Lun y Mié · Tarde · cerca del parcial»
- **THEN** the availability shows as a grid with Lunes and Miércoles marked in the afternoon and the detail «cerca del parcial»

#### Scenario: Open a tutoring aviso with free-text availability
- **WHEN** the schedule is «Martes»
- **THEN** the ficha shows «Martes» as written and no grid

### Requirement: Similar avisos in the ficha
The ficha of an item aviso with a category SHALL list up to four other public avisos of that category, and SHALL show nothing when there are none or the list fails.

#### Scenario: Similar avisos exclude the current one
- **WHEN** the ficha of a «Calculadoras» aviso loads
- **THEN** the similar avisos come from the public listing for «Calculadoras» and do not include the aviso being viewed

### Requirement: Recover a failed notice detail
The classified notice detail SHALL offer an in-place retry when a notice request fails, except when the notice is unavailable or the identifier is invalid. Changing the notice identifier or viewer SHALL start a fresh request without retaining the previous failure.

#### Scenario: Retry a temporary failure
- **WHEN** a notice detail request fails temporarily and the visitor chooses to retry
- **THEN** the detail refetches the same notice without navigation and displays the notice if the request succeeds

#### Scenario: Open an unavailable notice
- **WHEN** the API indicates that a notice is unavailable or the identifier is invalid
- **THEN** the detail shows «Aviso no disponible.» without a retry action

#### Scenario: Change the notice or viewer after a failed request
- **WHEN** the notice identifier or viewer changes after a failed request
- **THEN** the detail requests the notice for the current viewer and displays the new result instead of the previous failure
