## Why

The owner asks that "la app deberia asemejarse lo mas posible al concepto que tenia de la UI". Audit screens 14 and 47 still show a fantasy-themed wizard rather than the concept's short contribution flow.

The owner review clarifies: "la pagina de subir material es como una pagina en si misma mientras que en el concepto se ve que es un popup, y ademas deberia tener arriba de materia la universidad/facultad a la q la vas a subir".

## What Changes

- Recompose `/materiales/nuevo` around a searchable subject picker, one file, pastel resource-type choices and immediately available metadata.
- Match the desktop two-column composition and compact mobile layout, using an accessible modal over the initiating page, a full-screen mobile sheet, shared title, illustrations and tokens.
- Show a changeable university/faculty destination and real career context above the subject picker.
- Keep authentication, contextual subject selection, validation, restrictions and publication outcomes intact.
- Keep one file: the backend uses `FileInterceptor('file')`, not a multi-file endpoint. The upload backend remains unchanged; an optional UUID facultyId read filter scopes the subject picker without changing existing unfiltered reads.

## Capabilities

### New Capabilities
- `academic-resources/contribution-interface`: accessible concept-aligned contribution presentation.

### Modified Capabilities
None; existing publication and trust behavior remains unchanged.

## Impact

Frontend contribution dialog, intercepted/parallel route, local styles, regression tests and provenance usage; optional public subject-list faculty filter. No plan selectors, exact points, invented data or academic-approval claims. Archive after merge in a separate PR.
