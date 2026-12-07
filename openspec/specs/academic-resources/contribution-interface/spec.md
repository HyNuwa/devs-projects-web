# academic-resources/contribution-interface Specification

## Purpose
TBD - created by archiving change subir-material-concept-parity. Update Purpose after archive.

## Requirements

### Requirement: Short concept-aligned contribution flow
The authenticated contribution interface SHALL show subject, file, resource type, title and optional description together without a role-play wizard. It SHALL reuse the shared shell and concept tokens, support 390px and 1440px viewports, and provide visible focus and at least 44px interactive targets.

#### Scenario: Open without a file
- **WHEN** an authenticated user opens `/materiales/nuevo`
- **THEN** subject search, file selection, all resource types and title are available without completing a wizard step

#### Scenario: Contribute from a subject
- **WHEN** the subjectId query matches a loaded subject, including after signing in
- **THEN** that subject is selected, remains editable and is sent with the contribution

#### Scenario: One file and optional context
- **WHEN** a user supplies a supported file no larger than 25 MiB and valid required metadata
- **THEN** the existing single-file endpoint receives the file and metadata, including optional academic context only when supplied

#### Scenario: Invalid file or failed subject lookup
- **WHEN** file validation fails or subjects cannot be loaded
- **THEN** the interface explains the problem and permits correction or retry without presenting invented subjects

#### Scenario: Publication response
- **WHEN** the API publishes, holds, refuses a duplicate or rate-limits the contribution
- **THEN** the existing corresponding explanation and allowed links remain available without implying academic approval

#### Scenario: Mobile selected subject
- **WHEN** a known subject is selected on a narrow viewport
- **THEN** a compact subject summary offers a keyboard-operable change action and the file and metadata remain usable without horizontal overflow

#### Scenario: Real catalog year grouping
- **WHEN** published catalog placements are available, including while filtering the subject list
- **THEN** the picker groups subjects by their real career and year, ordered by numeric subject code within each year, without inferring years from codes
- **AND** subjects without placement data remain selectable in an explicitly unknown-year group

#### Scenario: Mobile upload composition
- **WHEN** the contribution form is viewed at 390px
- **THEN** the selected subject shows its real career and year when known, the selected file uses the resource type's colored icon, and the publish action stays fixed to the viewport bottom without being covered by navigation
- **AND** the title has one required marker rather than an asterisk and a second required label

#### Scenario: Open and dismiss over the initiating page
- **WHEN** an authenticated user follows any upload link inside the app
- **THEN** an accessible modal opens over that page, traps focus and preserves the contribution URL
- **AND** X, Cancelar and Escape return to the same page and restore focus to the initiating control

#### Scenario: Direct contribution URL and reload
- **WHEN** a contribution URL is loaded directly or reloaded
- **THEN** the dialog remains usable over a real catalog fallback and retains a valid subjectId
- **AND** dismissal returns to the remembered initiating page when available, otherwise the university catalog

#### Scenario: Change contribution destination
- **WHEN** the contributor changes the university/faculty selector above the subject list
- **THEN** subjects reload for that faculty, including subjects without published career placement, and the old subject and professor are cleared
- **AND** real university and faculty names and the selected subject's career when known appear without a plan or plan selector

#### Scenario: Mobile modal sheet
- **WHEN** the dialog opens at 390px
- **THEN** it fills the screen with a scrollable form body and a persistent publish bar that background navigation cannot cover
