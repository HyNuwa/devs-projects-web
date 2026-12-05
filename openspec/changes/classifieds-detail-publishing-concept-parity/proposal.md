## Why

The owner's goal is that "la app deberia asemejarse lo mas posible al concepto que tenia de la UI". The UI parity audit rates the aviso ficha (artboards AvisoDetalle and PerfilTutor, both mapped to `/clasificados/[id]`) and the publishing forms (PublicarVenta and PublicarTutoria) as low parity: one plain card with buttons, and one long form of native selects and a native file input. This change is slice 3b of the parity plan and builds on 3a (the listing).

## What Changes

- Item ficha (AvisoDetalle): breadcrumb Clasificados › categoría › título, a gallery with the intent chip, counter and thumbnails, the description, a buy card with category, title, price, a facts list (estado, categoría, materia, entrega, facultad, publicación and expiry), «Contactar» and save, who publishes with a link to their profile, the safety box and «Parecidos en Clasificados» from the same category.
- Tutoring ficha (PerfilTutor): a header with the author, intent chip, title, facultad and modality, a «Precio orientativo» box with «Contactar» and save, «Sobre la tutoría», the materias with a link to each materia, and «Disponibilidad» as a days by time-of-day grid when the schedule was written with the form's blocks, otherwise the schedule text as written.
- Publishing (PublicarVenta, PublicarTutoria): numbered sections, intent as four cards, five photo slots with cover, preview and removal instead of the native file input, category, condition, price mode, modality and contact method as chips, a searchable materias picker, day and time-of-day toggles that compose the existing schedule text, a live preview of the card, tips and a safety note.

Kept: contact only on request and signed in (C3), report, save, the «Aviso no disponible.» state, validation messages, five photos of 5 MB, photos that replace the saved ones, subjects loaded only for tutoring with retry that keeps the draft, and the publication outcome (published, prior review, or saved but not visible).

Not in this change: stars, ratings, «Dejar opinión» or review counts (C2); «Contactar por WhatsApp» or any channel shown before the request (C3); seller counts or verification badges the API does not give; a Temas field (the API has none; the coordinator will ask the owner about a real topics field as separate work, and the description is not parsed for topics).

## Capabilities

### Modified Capabilities
- `classifieds/discovery`: the ficha's composition for items and tutoring, and similar avisos.
- `classifieds/publishing`: the form's composition, photo slots and schedule blocks.

## Impact

Frontend only: `components/classifieds/NoticeDetail.tsx`, `components/classifieds/NoticeForm.tsx`, a new `lib/classified-schedule.ts`, and `lib/classifieds-client.ts` (types for `faculty.name` and `subject.code`, which the API already returns). No backend, API or data change: the schedule stays the same free text of up to 200 characters.
