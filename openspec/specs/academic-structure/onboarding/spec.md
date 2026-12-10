# academic-structure/onboarding Specification

## Purpose

Help new and existing students optionally choose their academic context and follow real materias without blocking participation or exposing private choices.

## Requirements

### Requirement: Optional academic setup and safe continuation
The system SHALL offer authenticated academic onboarding after registration and from academic settings. Students MUST be able to skip it without writes and continue to the sanitized local return path. Ordinary login and email verification SHALL remain unchanged.

#### Scenario: Register, skip and return
- **WHEN** a student registers from a local contribution destination and skips onboarding
- **THEN** they return to that destination without career or follow writes

#### Scenario: Unsafe destination
- **WHEN** the onboarding destination is an external URL or unsafe local-looking path
- **THEN** skip and successful save lead to the home page

#### Scenario: Signed-out entry
- **WHEN** a visitor opens onboarding without a session
- **THEN** they are directed to login with the current return path and no private data is requested

### Requirement: Real academic choices
The screen SHALL show only published catalog data for universidad, facultad, carrera and materias. It MUST NOT show plan versions, plan or year selectors, invented counts or degree durations. All catalog materias SHALL be available together; catalog year metadata MUST NOT be stored or described as a saved profile preference.

#### Scenario: Choose a carrera without plan or year selectors
- **WHEN** the student chooses a carrera
- **THEN** all of that carrera's catalog materias are available together, no plan/year controls are shown, and changing carrera clears staged selections

#### Scenario: Catalog failure or empty facultad
- **WHEN** catalog reading fails or the selected facultad has no published carreras
- **THEN** the screen shows a shared retry state or honest empty state, and completing later remains possible

#### Scenario: Catalog materia is not available for following
- **WHEN** a catalog materia has no code and therefore cannot be followed through the existing API
- **THEN** it remains visible with an unavailable explanation, cannot be selected, and the career can still be saved

#### Scenario: Late catalog response
- **WHEN** an old carrera request finishes after a newer selection
- **THEN** it does not replace the current carrera's materias

### Requirement: Additive private persistence
Saving SHALL append an absent carrera as cursando while preserving existing careers and statuses, and add selected materia follows without removing existing follows. All choices SHALL remain private under existing owner-only APIs. The screen SHALL navigate only after every requested write succeeds.

#### Scenario: Existing declarations and follows
- **WHEN** a student saves a new carrera and selected materias with existing declarations and follows
- **THEN** existing careers, statuses and follows remain; the new choices appear in academic settings and Mochila

#### Scenario: Career limit
- **WHEN** a student already has ten carreras and tries to add another
- **THEN** no declaration or follow is written, and the screen explains how to manage existing careers

#### Scenario: Partial save
- **WHEN** the carrera is saved but a materia follow fails
- **THEN** the screen explains partial success, preserves selections, does not navigate, and retry is safe

### Requirement: Responsive accessible onboarding
The screen SHALL follow the established canvas identity with voseo, labeled keyboard-operable controls, visible focus, loading/error/empty/saving states and at least 44px action targets. It SHALL remain usable without horizontal overflow at 1440px and 390px.

#### Scenario: Small-screen setup
- **WHEN** the student chooses a carrera and materias at 390px
- **THEN** every choice, preview and continuation action remains readable and operable
