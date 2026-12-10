# study-space/mochila Specification

## Purpose

Give each student a private place to return to saved study materials and their own activity, separate from their public profile.

## Requirements

### Requirement: Private study dashboard
The system SHALL provide Mochila at `/mi-espacio/mochila` exclusively for the authenticated owner, separate from the public profile. It SHALL be the first Mi espacio tab alongside Mi perfil, Tu progreso, Mis aportes and Configuración. The page SHALL say "Tu mochila es privada: solo la ves vos".

#### Scenario: Signed-out access
- **WHEN** a signed-out visitor opens Mochila or requests the saved-material read
- **THEN** the page directs them to sign in and the API refuses unauthenticated access without returning private data

#### Scenario: Owner opens Mochila
- **WHEN** a signed-in student opens Mochila
- **THEN** they see their greeting, actual available level and counts, Guardados, Próximos eventos they marked Me interesa and their latest three submissions with status and a link to Mis aportes
- **AND** no data is added to their public profile, no interested person's identity is revealed, and publication is never called academic approval

### Requirement: Private saved-material read
The system SHALL provide a paginated saved-material read scoped solely to the authenticated user. It SHALL apply existing public material visibility, stable reverse save chronology and a maximum page size of 30, returning accurate visible totals, normal material DTOs and each owner's actual saved timestamp. Guardados SHALL use compact rows inside one card with the material type, title, subject link, academic cycle when known, helpful count, saved time and a working bookmark removal button. Only supported saved categories SHALL have tabs; "Ver los N" SHALL open the full paginated view.

#### Scenario: Another user's bookmarks
- **WHEN** a user requests their saved-material page
- **THEN** only that user's bookmarks are considered and no supplied user identifier can select another owner

#### Scenario: Material no longer publicly visible
- **WHEN** a saved material is deleted or not public under existing moderation visibility
- **THEN** it is absent from both the page and its total

#### Scenario: Owner removes a saved material
- **WHEN** the owner activates the material's bookmark button
- **THEN** the existing saved-state API removes the bookmark and the list refreshes with accurate totals
- **AND** a failed removal leaves the list intact and shows an explicit retryable error

### Requirement: Honest responsive states
The dashboard SHALL reuse shared visual components and owner-authorized illustrations at desktop and mobile widths, use contrast-safe app tokens and retain visible focus and 44px interactive targets. It SHALL NOT show plan selectors, exact points, invented counts or unsupported functionality.

#### Scenario: Empty or unavailable section
- **WHEN** a section has no records
- **THEN** it shows an illustrated empty state
- **WHEN** a section read fails
- **THEN** it shows an explicit retryable error, not a zero or an empty-success state
