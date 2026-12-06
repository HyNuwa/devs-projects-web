## ADDED Requirements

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
