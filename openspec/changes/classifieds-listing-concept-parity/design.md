## Context

The concept artboards `Clasificados` and `ClasificadosTutorias` (1440px) and `MovilClasificados` (390px) define the listing. PR #186 shipped the pieces this screen reuses: `page-container`, `home-ui` (eyebrow, illustrations, hand notes, card action, focus ring) and the pastel tokens.

## Decisions

- **One form, two places**: the hero search input and its «Buscar» button belong to the filter form through the `form` attribute, so search and filters submit together and the existing URL, retry and catalog behavior stays unchanged.
- **Chips are links**: category chips (Todo, Compra y venta) and intent chips (Tutorías) change one URL parameter and keep the rest, dropping `offset`. The active chip carries `aria-current`. A hidden input keeps the chosen category in the form.
- **Filter row**: always visible from `lg`; on phones it is behind «Filtros» and opens by itself when a filter of that row is active, so the first screen shows the list (MovilClasificados).
- **Sort**: the API orders by newest only, so the bar states «Más recientes» as text and offers no selector.
- **Cards**: item cards show the first photo of a public notice (the API already hides photos of non-public ones) or an icon; tutoring cards on Todo show the author's avatar or initials in the photo slot. Publication time comes from `createdAt`; author avatar from `author.avatarUrl`; both are fields the API already returns.
- **Conflicts**: no stars, ratings, review counts or «Mejor valorados» (C2); the listing never shows a contact channel, the ficha keeps «Contactar» on request and signed in (C3); intent chip counts are not shown because the API does not return them.
- **Accessibility**: secondary text keeps `#5A6178`/`#3D4459`; no 10.5/11px text; badges use navy or paired ink on pastels; every touched target is at least 44px; hand notes and the title dot are `aria-hidden`; visible focus ring on every control.

## Risks

- PR #194 moves `useClassifiedSubjects` to `lib/`; this change keeps the hook where it is so whichever merges second only moves an import.
