## MODIFIED Requirements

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
