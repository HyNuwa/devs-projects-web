# study-space/subject-follows Specification

## Purpose

Let each student privately follow materias and return to the current public resources and new contributions in the subjects they study.

## Requirements

### Requirement: Owner-only subject following

Authenticated users SHALL be able to follow and unfollow a materia from its page and manage their followed materias in Mochila. Following SHALL be idempotent; visiting SHALL NOT implicitly follow. All follow state and visit timestamps SHALL remain private to the session owner and SHALL NOT appear on the public profile or public materia responses.

#### Scenario: Signed-out visitor

- **WHEN** a signed-out visitor opens a materia
- **THEN** its follow entry directs them to sign in with a return path
- **AND** private follow/list/view APIs refuse unauthenticated access without returning state

#### Scenario: Follow and unfollow

- **WHEN** a signed-in student follows a materia twice
- **THEN** only one private relation exists and the original visit baseline is preserved
- **WHEN** they unfollow it
- **THEN** it disappears from their list without affecting another user's relation

### Requirement: Real resource and novelty counts

Mochila SHALL list followed materias with current public resource counts and "Al día" or the actual number of new currently public materials and public experiences since the last visit. First-public time SHALL be used only if already represented in the schema; otherwise the explicitly approved createdAt fallback SHALL be disclosed in the PR. Restoration time SHALL NOT make old records count as new. No column SHALL be added solely to represent first-public time.

#### Scenario: Mixed contribution visibility

- **WHEN** a followed materia has new public materials, public course reviews and public final experiences, plus pending, removed and old restored records
- **THEN** only the current public new contributions count as novedades and only current public undeleted materials count as resources

#### Scenario: Student views a followed materia

- **WHEN** the signed-in student opens that materia
- **THEN** their visit baseline advances and previously counted contributions no longer appear as new
- **AND** an older overlapping request cannot move the baseline backwards

### Requirement: Responsive honest private states

The follow list SHALL be bounded and paginated, use shared tokens and 44px interactive controls with visible focus, and distinguish loading/error/empty states without invented counters. No public follower list, plan selector, tutor rating or global notification system SHALL be added.

#### Scenario: Empty or failed list

- **WHEN** the owner follows no materias
- **THEN** Mochila shows an illustrated empty state and a working catalog entry point
- **WHEN** the list fails
- **THEN** it offers retry without treating unavailable counts as zero

#### Scenario: Aligned materia actions

- **WHEN** the materia page renders either follow state or the signed-out follow link
- **THEN** it uses the same shared large Button height and typography as the adjacent review and upload actions

### Requirement: Reversible private storage

The relation SHALL cascade when its account or materia is deleted. Its migration SHALL support tested rollback and reapplication on disposable PostgreSQL 18 without modifying existing user or subject rows.

#### Scenario: Migration round trip

- **WHEN** the migration is applied, rolled back and applied again
- **THEN** its constraints and indexes work, existing rows remain unchanged and the new table can be removed independently
