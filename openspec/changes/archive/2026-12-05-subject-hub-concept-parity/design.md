## Context

The concept artboards `Materia` (1440px) and `MovilMateria` (390px) define the page. PR #182 shipped `PageTitle`, the breadcrumb bar, `page-container`, the pastel tokens and the wave footer; PR #186 shipped `home-ui` (eyebrow, section header, card action, focus ring, illustrations).

## Decisions

- **Type tiles are links**: each tile sets `resourceType` in the URL and keeps `q` and `carrera`; the active tile carries `aria-current` and links back without the filter. The parameter name is the one `/buscar` uses, so the scoped-search spec ("resource type when present") holds.
- **Counts**: one `GET /materials?subjectId&resourceType&limit=1` per type, read from `meta.total`. The API has no facet endpoint; six small public reads keep the change frontend-only. A failed count hides only that number.
- **Order**: the API orders by relevance or newest, so the list says «los más recientes primero» instead of the concept's «los que más sirvieron».
- **Cómo les fue**: the latest three of `GET /discovery/course-reviews` and `GET /discovery/exam-experiences` for the materia, merged by date, rendered with `ExperienceCard`. Its failure shows an inline retry and never blocks materials.
- **Layout**: one grid; on `lg` the main column spans the side rows, on phones the figures come right after the header and the cátedra and write card after the lists, as MovilMateria orders them.
- **Tabs removed**: the single «Materiales» tab had no siblings; the list is a labelled region instead of a one-tab tablist.
- **Conflicts**: no plan selector (C6); reseñas, finales and profesores show no «Me sirvió» or score (C4) — the material «Me sirvió» stays, it is the material helpfulness signal of `academic-resources/trust`; copy says «compartidos», never «aprobados» (C8).
- **Accessibility**: secondary text keeps `#5A6178`/`#3D4459`; no 10.5/11px text; pills use navy on pastels; every touched target is at least 44px; the title dot and the cat are decorative; visible focus ring everywhere.
