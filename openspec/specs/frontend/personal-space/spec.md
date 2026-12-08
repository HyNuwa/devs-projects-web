# frontend/personal-space Specification

## Purpose
TBD - created by archiving change mi-espacio-concept-parity. Update Purpose after archive.

## Requirements

### Requirement: Private personal-space pages
The frontend SHALL provide settings, progress and contributions pages using only existing authenticated APIs. Settings SHALL group supported account/profile, public appearance, studies and career requests behind side navigation, without role-play vocabulary or unsupported privacy, notification, session and data-management settings. Mi espacio navigation SHALL link only to existing pages.

#### Scenario: Student opens settings
- **WHEN** a student opens `/mi-espacio/configuracion` or `/profile/me`
- **THEN** they can edit their existing account details and access public appearance, studies and requests without scrolling through unrelated sections

### Requirement: Private contributions overview
The frontend SHALL provide `/mi-espacio/aportes` with type tabs, per-status count tiles, and rows with type icon, subject/date, explicit available actions and moderation reasons; all counts derive from the submissions response, and contextual side panels derived from the same response. Existing reasons, resubmission, appeal and management actions SHALL remain available. Publishing SHALL NOT be labelled approval.

#### Scenario: Student filters contributions
- **WHEN** the student selects a status or content type
- **THEN** only matching submissions appear, counts reflect the returned data, and anonymous contributions remain private

#### Scenario: Old submissions link
- **WHEN** a student follows `/profile/me#mis-envios`
- **THEN** the frontend redirects to the private contributions page

### Requirement: Progress composition
The progress page SHALL provide Mi espacio navigation, a lime level or unlock card, a two-column desktop composition, and filters for all, earned and pending badges. Existing points, movements, privileges and gem art SHALL remain. It SHALL link to existing customization instead of announcing it as future work.

#### Scenario: Student filters badges
- **WHEN** the student selects Ganadas or Por ganar
- **THEN** only the matching badge group is displayed and their progress and existing movements remain accessible

#### Scenario: Pending badge filter preserves unseen earned badges
- **WHEN** the badge section enters the viewport while Por ganar is selected
- **THEN** unseen earned badges are not marked seen until their group is displayed

#### Scenario: Mobile contribution-type navigation
- **WHEN** the contribution overview is viewed at 390px
- **THEN** the five type tabs stay in one horizontally scrollable row with a visible overflow cue, keyboard access and targets at least 44px high
