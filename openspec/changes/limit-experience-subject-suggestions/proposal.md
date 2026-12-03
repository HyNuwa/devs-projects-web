## Why

Experiencias only shows materias, but every debounced search currently asks discovery to also query materials, events and classifieds.

## What Changes

- Let Experiencias request only materias from the existing bounded suggestions endpoint.
- Keep existing grouped discovery behavior for requests that do not opt in.

## Capabilities

### Modified Capabilities

- `academic-community/experiences`: Limit materia searches to materia lookups.

## Impact

The shared Experiencias search component and public discovery suggestions endpoint change. The grouped response and existing callers retain their contract.
