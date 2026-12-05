## Context

The concept artboards `Universidades`, `Universidad`, `Facultad` and `Carrera` (1440px) define the four steps; there is no phone artboard for them, so phones stack the same blocks in one column. The shared pieces from #182 and #186 are reused: `page-container`, `PageTitle`, `Breadcrumb`, the pastel tokens and `home-ui` (eyebrow, illustrations, hand notes, focus ring).

## Decisions

- **Two-tone titles**: the name is split in two halves by words (the first half navy, the rest blue), so «Universidad Nacional / de Jujuy» and «Ingeniería / Informática» match the concept; one-word names stay navy. The full name stays one heading for assistive technology.
- **Facultad title**: «Carreras de» plus the facultad name without its leading «Facultad de»; other names keep «Carreras de la» and the full name. The eyebrow always shows the full name.
- **Illustrations**: Universidades uses hero-universidades, Universidad hero-campus, Facultad hero-ingenieria only when the name contains «Ingenier» and hero-campus otherwise; closing cards use gato-cargando and gato-checklist. All are hidden below `md` so content comes first on phones.
- **Emphasis from data**: no status marks. The ubicación's universidad (already first) spans two columns with large counts and «Tu ubicación». Card actions are filled when the item has published materials and outlined otherwise, which replaces the concept's «Activa»/«Próximamente».
- **Search on Universidades**: the catalog has no universidad search, so the hero search sends `q` to `/buscar`, the material search, and says so in its label.
- **Carrera filters**: año chips (`aria-pressed`) and an accent-insensitive name search are client state, not URL, since the spec defines no such parameters. The first two años start expanded and the rest collapsed with their names listed; a chosen año or a search expands the matching sections and hides the others. «Optativas» behaves as one more section.
- **Counts**: only catalog fields: universidad facultades and materiales; facultad carreras and materiales; carrera años, materias, créditos and materiales (the sum over its materias). Year chips show materias and créditos of that año.
- **Accessibility**: secondary text keeps `#5A6178`/`#3D4459`; no 10.5/11px text; every touched target at least 44px; hand notes, the title dot and badges with initials are decorative and hidden; visible focus ring everywhere.

## Risks

- Slice 4b rebuilds `subjects/SubjectHub.tsx` in parallel; this change does not touch it. Both add illustrations to `home-ui.tsx`, so whichever merges second resolves a small list conflict.
