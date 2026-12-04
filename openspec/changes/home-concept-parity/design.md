## Context

The concept artboards `Main` (1440px) and `MovilInicio` (390px) define the Portada. PR #182 shipped the shared pieces this page reuses: `page-container`, `PageTitle`, pastel and lime tokens, shadows and the wave footer.

## Decisions

- **One client component per section** (`HomeHero`, `RecentResources`, `UpcomingEventsBlock`, `HomeExperiences`, `HomeClassifieds`, `HomeTutoring`, `HomeUploadPrompt`, `HomeStatsBand`), each reading its own endpoint, so one failing API hides or degrades one block only. Shared heading, eyebrow, link and illustration pieces live in `components/home/home-ui.tsx`.
- **Data sources**: recent resources `GET /discovery/materials?sort=RECENT&limit=4`; experiencias `GET /discovery/experiences/overview` (its `recent`); classifieds and tutorías `GET /classifieds` with `tab=items|tutoring` and the chip's `intent` or `category`; «Esta semana» `GET /events?when=week`, counting distinct eventos of the first page and adding «+» when another page exists; band counts from `meta.total` of materials, course reviews and exam experiences with `limit=1`.
- **Empty and failure states**: resources show an empty state with «Subir material» and a retry on failure (the core block); classifieds keep the publish card and say the filter has no avisos; events, experiencias, tutorías and the band are not rendered without data.
- **Experiencias** reuse the shared `ExperienceCard`, the one card the experiences spec defines, instead of a second compact card.
- **Conflicts**: tutoring cards show author, intent, title, materias, price, modality and schedule, never ratings (C2); event cards keep the interest count without avatars (C3); experiencias carry no «Me sirvió» (C4).
- **Accessibility**: secondary text keeps `#5A6178`/`#3D4459`; no 10.5/11px text; badges use navy text on pink and blue (white fails); every touched target is at least 44px; handwritten notes and the title dot are `aria-hidden`; the lime CTA uses a white focus ring on blue.
- **Illustrations**: palette PNGs from `design/canvas/home/project/` converted to lossless WebP (smaller than lossy WebP or AVIF for flat art), served through `next/image` with intrinsic width and height; only the hero is preloaded.

## Risks

- Usage rights of the concept illustrations are pending the owner's confirmation.
- The «Esta semana» count reads the listing's first page (20 fechas); beyond it the card says «N+».
