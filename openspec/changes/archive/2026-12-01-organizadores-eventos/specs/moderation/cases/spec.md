## ADDED Requirements

### Requirement: Organizer verification work
The panel SHALL offer an Organizadores view. ADMIN and SUPERADMIN SHALL be able to approve, reject and revoke verification with a reason. A MODERATOR SHALL be able to review and remove members of verified agrupaciones only within their alcance and without access to official contacts.

#### Scenario: Moderator views a verified agrupación
- **WHEN** a MODERATOR opens an agrupación in their alcance
- **THEN** they can remove members but cannot see the official contact or decide verification

### Requirement: Organizer moderation history
The shared immutable history SHALL record verification decisions and staff member removals with actor, agrupación, action, date and reason, plus the user for member removals. Verification decisions SHALL be visible only to ADMIN and SUPERADMIN. Member removals SHALL follow alcance.

#### Scenario: Audited withdrawal
- **WHEN** an ADMIN withdraws verification with a reason
- **THEN** Historial shows the actor, agrupación, action, date and reason without exposing the official contact

#### Scenario: Scoped removal
- **WHEN** a MODERATOR removes a publishing member of an agrupación from a facultad they cover with a reason
- **THEN** the member loses publishing access and the removal is visible only to staff with the required alcance
