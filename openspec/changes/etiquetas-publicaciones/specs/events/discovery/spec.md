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

### Requirement: Listing filters
The listing SHALL offer these filters, combinable and kept in the URL so the view can be shared:
- **Mi facultad**, shown only when the viewer has a facultad. It keeps eventos of that facultad whose audiencia is «Mi facultad», plus every evento whose audiencia is «Toda la universidad» or «Abierto a todos».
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
- **THEN** FI eventos for «Mi facultad» and every «Toda la universidad» or «Abierto a todos» evento are shown, and an FCE evento for «Mi facultad» is not

#### Scenario: Guardados while signed out
- **WHEN** a signed-out visitor activates Guardados
- **THEN** they are asked to sign in and returned to the listing with the filter applied

### Requirement: Portada block
The Portada SHALL show up to 3 upcoming public eventos under «Próximamente en la <facultad>» when a facultad is known, or «Próximos eventos» otherwise. It links to `/eventos/calendario` as «Ver calendario». When there are none, the block SHALL NOT be shown. Before the eventos it SHALL show an «Esta semana» card with the number of distinct eventos the listing's «Esta semana» filter has, linking to that filter; the card SHALL NOT be shown when that number is zero or cannot be read.

#### Scenario: FI student opens the Portada
- **WHEN** an FI student opens `/` and FI has 5 upcoming eventos
- **THEN** the block shows the next 3 and «Ver calendario»

#### Scenario: Eventos this week
- **WHEN** the listing's «Esta semana» filter has 4 fechas of 3 eventos
- **THEN** the «Esta semana» card reads «3 eventos» and links to `/eventos?when=week`
