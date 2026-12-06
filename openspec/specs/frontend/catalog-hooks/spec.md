# frontend/catalog-hooks Specification

## Purpose

TBD.

## Requirements

### Requirement: Shared frontend catalog hooks

Events and classifieds SHALL import the faculty options hook from shared frontend lib code. The classifieds listing and notice form SHALL import the subject options hook from shared frontend lib code.

#### Scenario: Faculty options load

- **WHEN** a consumer mounts the faculty hook
- **THEN** it loads institutions and labels each faculty with its university's short name

#### Scenario: Subject loading is activated only for tutorías

- **WHEN** a consumer enables the subject hook for tutorías
- **THEN** it loads the subject options, but does not request them while initially disabled

#### Scenario: A catalog request fails

- **WHEN** either catalog request fails
- **THEN** its hook exposes a retry that can load the options again
