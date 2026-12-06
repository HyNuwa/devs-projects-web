## Why

The owner asks that "la app deberia asemejarse lo mas posible al concepto que tenia de la UI". Audit screens 14 and 47 still show a fantasy-themed wizard rather than the concept's short contribution flow.

## What Changes

- Recompose `/materiales/nuevo` around a searchable subject picker, one file, pastel resource-type choices and immediately available metadata.
- Match the desktop two-column composition and compact mobile layout, using the existing shell, title, breadcrumbs, illustrations and tokens.
- Keep authentication, contextual subject selection, validation, restrictions and publication outcomes intact.
- Keep one file: the backend uses `FileInterceptor('file')`, not a multi-file endpoint. No backend changes.

## Capabilities

### New Capabilities
- `academic-resources/contribution-interface`: accessible concept-aligned contribution presentation.

### Modified Capabilities
None; existing publication and trust behavior remains unchanged.

## Impact

Frontend contribution component, local styles, regression tests and provenance usage. No plan selectors, exact points, invented data or academic-approval claims. Archive after merge in a separate PR.
