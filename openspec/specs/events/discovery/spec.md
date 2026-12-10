# events/discovery Specification

## Purpose

Lets anyone find upcoming eventos of the universidad: the listing with its filters, the month calendar, the ficha of each evento, eventos in search and the Portada block.

## Requirements

### Requirement: Discover publications by shared tags
Public listing cards and detail pages SHALL show each tag as a chip linking to the corresponding listing filtered by that tag. Preserve the tag as a URL-backed filter alongside existing filters. Shared search SHALL match tags by their folded keys. Suggestions SHALL rank matching public tags by actual usage with a short limit and never identify users. Hidden or removed items SHALL contribute no public tags.

#### Scenario: Open a tag landing
- **WHEN** a visitor follows a tag chip
- **THEN** the listing opens with the tag filter applied and can be shared by URL

#### Scenario: A tagged item is moderated
- **WHEN** the only public item carrying a tag is hidden or removed
- **THEN** this tag no longer appears in public results or suggestions

### Requirement: Only public eventos are shown
Every surface in this capability SHALL show only eventos that are publicly visible under the shared publication status (see moderation/publication). Deleted eventos SHALL never be shown.

#### Scenario: Evento in revisión previa
- **WHEN** an evento is `En revisión previa`
- **THEN** it does not appear in the listing, the calendar, search or the Portada, and its ficha answers as not found to everyone but its author

### Requirement: Eventos listing
`/eventos` SHALL list one entry per upcoming fecha of every public evento, ordered by start time. «Upcoming» means a fecha that has not ended, or, without an end, that started less than 3 hours ago. An evento with several upcoming fechas SHALL appear once per fecha, and each entry links to the same ficha with that fecha selected.

When the viewer has a facultad, the entries of that facultad SHALL come first, and entries of other facultades SHALL show the chip «Facultad cercana». The viewer's facultad is:
- for a signed-in viewer, the facultades of their carreras;
- otherwise, the facultad chosen in «¿Qué estudiás?» on this device.

The listing SHALL load more entries on demand. Each entry SHALL show:
- the cover;
- the title, tipo and facultad;
- the fecha and start time;
- the place, or «Virtual»;
- the Me interesa count;
- «Gratis» when it applies.

Signed-out visitors SHALL be able to browse the listing.

#### Scenario: Ciclo with three fechas
- **WHEN** a public evento has fechas on 17 Oct, 14 Nov and 12 Dec, and today is 1 Oct
- **THEN** the listing shows three entries in date order, each linking to the same ficha

#### Scenario: Viewer from FI
- **WHEN** a signed-in student of an FI carrera opens `/eventos`
- **THEN** FI entries come first, and an FCE entry shows «Facultad cercana»

#### Scenario: Past fecha
- **WHEN** a fecha ended yesterday
- **THEN** it does not appear in the listing

### Requirement: Listing filters
The listing SHALL offer these filters, combinable and kept in the URL so the view can be shared:
- **Mi facultad**, shown only when the viewer has a facultad. It keeps eventos of that facultad whose audiencia is «Mi facultad», plus every evento whose audiencia is «Toda la UNJu» or «Abierto a todos».
- **Esta semana**: fechas from today through Sunday.
- **Fin de semana**: fechas on the coming Saturday and Sunday. On a Saturday or Sunday, the current weekend: from today through Sunday.
- **Tipo**: one or more tipos.
- **Horario**: mañana (before 13:00), tarde (13:00 to 18:59) or noche (19:00 and later), by start time.
- **Gratis**.
- **Guardados**: the viewer's saved eventos (see events/interest). It needs a session.

A «Me interesan» tab SHALL list the eventos the viewer marked (see events/interest), and it needs a session. A filter that leaves nothing SHALL show an empty state with a way to clear the filters.

#### Scenario: Weekend filter
- **WHEN** a visitor applies Fin de semana on a Wednesday
- **THEN** only fechas on the coming Saturday and Sunday are shown, and the URL holds the filter

#### Scenario: Mi facultad and audiencia
- **WHEN** an FI student applies Mi facultad
- **THEN** FI eventos for «Mi facultad» and every «Toda la UNJu» or «Abierto a todos» evento are shown, and an FCE evento for «Mi facultad» is not

#### Scenario: Guardados while signed out
- **WHEN** a signed-out visitor activates Guardados
- **THEN** they are asked to sign in and returned to the listing with the filter applied

### Requirement: Destacado
The listing SHALL show as Destacado the public evento with the most Me interesa among those with a fecha in the next 7 days. Ties go to the earliest fecha. When no evento has a fecha in the next 7 days, no Destacado SHALL be shown. The Destacado SHALL NOT be chosen by hand.

#### Scenario: Most marked evento
- **WHEN** two eventos this week have 12 and 30 Me interesa
- **THEN** the one with 30 is the Destacado

### Requirement: Month calendar
`/eventos/calendario` SHALL show a month grid with each day's public fechas, starting on the current month, with «Mes anterior» and «Mes siguiente». Each day SHALL show up to 2 titles, colored by tipo, and a «Ver todo el día» control when there are more. Days before today SHALL appear dimmed. The listing filters SHALL apply to the calendar too.

A month SHALL return at most 1000 fechas, the earliest first. When a month has more, the calendar SHALL say «Este mes tiene más fechas de las que se pueden mostrar. Usá los filtros para ver menos.»

#### Scenario: Busy day
- **WHEN** a day has 4 fechas
- **THEN** it shows 2 titles and «Ver todo el día», which lists all 4

#### Scenario: Earlier month
- **WHEN** a visitor moves to the previous month
- **THEN** its fechas are shown, dimmed because they already passed

#### Scenario: Month over the cap
- **WHEN** a month has 1001 public fechas
- **THEN** the calendar shows the first 1000 by start and the note saying the month has more fechas than can be shown

### Requirement: Ficha of an evento
`/eventos/[id]` SHALL show:
- the flyers, with the cover first;
- the title, tipo, «Gratis» or the price note, and the facultad;
- the description;
- «Quién organiza» (see events/publishing);
- the place with «Abrir en el mapa», a link to a Google Maps search for the place, the facultad and the universidad;
- the online link, when there is one;
- «Inscribirme», only when there is a registration link. It opens that link in a new tab and says it leads to the organizer's form;
- the cupo, when there is one, marked as informative;
- the Me interesa count;
- Me interesa, Guardar, Compartir and Reportar.

The fecha selected from the listing (or the next upcoming one) SHALL be shown as «Esta fecha», and the other upcoming fechas under «Otras fechas». A link whose selected fecha is unknown, past or malformed SHALL open the ficha with the next upcoming fecha. When no fecha is upcoming, the ficha SHALL stay reachable and say «Ya pasó», without «Inscribirme».

Compartir SHALL use the device's share sheet when the browser offers one, and otherwise copy the link and confirm it.

#### Scenario: Ficha opened from the second fecha
- **WHEN** a visitor opens the 14 Nov entry of a three-fecha evento
- **THEN** the ficha shows 14 Nov as «Esta fecha», and 12 Dec under «Otras fechas»

#### Scenario: Past evento from a shared link
- **WHEN** someone opens the ficha of an evento whose last fecha was last week
- **THEN** the ficha loads, says «Ya pasó», and shows no «Inscribirme»

#### Scenario: No registration link
- **WHEN** an evento has no registration link
- **THEN** its ficha shows no «Inscribirme»

#### Scenario: Share on desktop without a share sheet
- **WHEN** a visitor activates Compartir in a browser without a share sheet
- **THEN** the ficha's link is copied and the page confirms it

#### Scenario: Truncated fecha link
- **WHEN** someone opens a ficha link whose `date` was cut off and is not a valid fecha id
- **THEN** the ficha loads with the next upcoming fecha as «Esta fecha»

#### Scenario: Map link
- **WHEN** a visitor opens the ficha of an evento in «Aula 15» of the Facultad de Ingeniería
- **THEN** «Abrir en el mapa» searches for the place, the facultad and the universidad

### Requirement: Eventos in search
Search (`/buscar` and its suggestions) SHALL include public eventos with an upcoming fecha whose title or description matches the query, as their own group, with each result linking to its ficha. Past eventos SHALL NOT appear. Title, description and query SHALL be compared ignoring case, accents and extra spaces, the same way for all three; other characters SHALL be kept. A query that is empty after that SHALL find no eventos.

#### Scenario: Searching «programación»
- **WHEN** a visitor searches «programación» and an upcoming evento is titled «Jornada de Programación Competitiva»
- **THEN** the results include an Eventos group with that evento

#### Scenario: Symbols in the title
- **WHEN** a visitor searches «c^2» and an upcoming evento is titled «C^2 Hack»
- **THEN** that evento is found

#### Scenario: Query of only a symbol
- **WHEN** a visitor searches «^» and no upcoming evento has «^» in its title or description
- **THEN** no evento is found

### Requirement: Portada block
The Portada SHALL show «Próximamente en la FI» (named after the viewer's facultad when known), with up to 3 upcoming public eventos of the viewer's facultad, or of the universidad when no facultad is known. It links to `/eventos/calendario` as «Ver calendario». When there are none, the block SHALL NOT be shown. Before the eventos it SHALL show an «Esta semana» card with the number of distinct eventos the listing's «Esta semana» filter has, linking to that filter; the card SHALL NOT be shown when that number is zero or cannot be read.

#### Scenario: FI student opens the Portada
- **WHEN** an FI student opens `/` and FI has 5 upcoming eventos
- **THEN** the block shows the next 3 and «Ver calendario»

#### Scenario: Eventos this week
- **WHEN** the listing's «Esta semana» filter has 4 fechas of 3 eventos
- **THEN** the «Esta semana» card reads «3 eventos» and links to `/eventos?when=week`

### Requirement: Organizer backing on discovery surfaces
The listing cards and Destacado SHALL identify either the verified organizador that backs the evento or «Publicado por la comunidad». Event responses SHALL NOT expose an agrupación's official contact or member list as part of its backing.

#### Scenario: Mixed organizer backing
- **WHEN** the listing shows a supported evento and a community evento
- **THEN** the supported card identifies the verified agrupación and the other card shows «Publicado por la comunidad»

### Requirement: Events from followed organizers
Eventos and its calendar SHALL offer signed-in viewers a combinable, URL-backed «Organizadores que seguís» filter. The filter SHALL include only public fechas eligible for the current view that are backed by verified organizadores the viewer follows. It SHALL NOT include a merely marked or saved evento based on that mark or save. A signed-out viewer activating the filter SHALL be taken to sign-in and returned with the filter applied.

#### Scenario: Organizer's next evento
- **WHEN** an account follows a verified organizer and uses the filter
- **THEN** the organizer's eligible public fechas display without requiring any Me interesa mark

#### Scenario: An organizer is no longer verified
- **WHEN** someone filters by organizers they follow after one organizer's verification is withdrawn
- **THEN** fechas backed by that organizer are no longer included
