# frontend/contribution-continuity Specification

## Purpose

Preserve an academic contribution's destination across authentication and retain its subject context without implying academic endorsement of shared materials.

## Requirements

### Requirement: Safe authentication continuity
The application SHALL preserve the local pathname, query and fragment of a protected action through login, registration and password recovery. Successful login or registration SHALL return there. Password reset SHALL return to login with the destination retained. External, protocol-relative and backslash destinations SHALL fall back to home.

#### Scenario: Signed-out visitor starts an upload
- **WHEN** a signed-out visitor opens a protected upload URL with subject context
- **THEN** login receives that complete local destination and successful login returns to it

#### Scenario: Visitor switches to registration or recovery
- **WHEN** the visitor follows registration or password recovery from login, using either the form links or the reduced header action
- **THEN** auth links retain the destination, registration returns to it, and the recovery email and subsequent login retain it

#### Scenario: Malicious destination
- **WHEN** an auth destination is external, protocol-relative or contains a backslash
- **THEN** successful authentication navigates to home, never to that destination

#### Scenario: Existing session and loading
- **WHEN** the session is loading or the visitor is already authorized
- **THEN** the guard does not redirect to login and only renders protected content once authorized

### Requirement: Contextual material contribution
An upload started from a subject SHALL retain that subject through authentication. The upload SHALL select only subjects present in its loaded options and SHALL let the contributor change the selection.

#### Scenario: Known subject
- **WHEN** an upload URL includes a known subject id
- **THEN** that subject is selected when options finish loading, and the contributor can choose another

#### Scenario: Unknown subject or no context
- **WHEN** the URL has no subject id or an unknown id
- **THEN** the required subject selection remains empty until the contributor chooses a valid subject

### Requirement: Shared materials do not imply endorsement
The subject hub SHALL describe available materials as shared resources, not academically approved resources. This SHALL NOT change publication or moderation behavior.

#### Scenario: Subject with or without materials
- **WHEN** the material section or its empty state is shown
- **THEN** its copy does not imply academic approval
