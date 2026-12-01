## ADDED Requirements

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
