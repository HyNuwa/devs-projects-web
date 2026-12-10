# Proposal

## Why

The canvas's «¿Qué estudiás?» screen is missing. New students can create an account but must discover academic settings and materia following separately.

## What Changes

- Add an optional, authenticated `/onboarding` screen after registration and a way to reopen it from academic settings.
- Choose a published carrera from the real institutional catalog and optionally follow its materias, with a live selection preview.
- Preserve safe return paths, existing private careers and follows, and allow skipping without writes.
- Adapt the canvas to the current domain: no plan versions, plan/year selectors, invented durations, counts, or persistent year claims. Show all catalog materias together.

## Capabilities

### New Capabilities
- `academic-structure/onboarding`: optional first-run academic setup using the existing private career and subject-follow contracts.

### Modified Capabilities
None. Existing authentication, institutions and subject-follow API contracts stay unchanged.

## Impact

Frontend route, onboarding components, registration handoff, reduced header and academic settings entry. Reuses existing catalog, career declaration and follow APIs; no migrations, dependencies or backend changes.
