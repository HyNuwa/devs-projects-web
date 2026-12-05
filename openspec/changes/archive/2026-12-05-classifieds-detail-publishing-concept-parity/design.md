## Context

The concept artboards AvisoDetalle and PerfilTutor show one aviso; the app has one route for both, `/clasificados/[id]`, so the ficha picks the layout by intent. PublicarVenta and PublicarTutoria map to `/clasificados/nuevo` and `/clasificados/[id]/editar`. Slice 3a shipped the shared parts reused here: `IntentChip`, `TutoringGuide`, the primary and secondary actions.

## Decisions

- **Layout by intent**: SELL and SEEK_ITEM use the gallery and buy card; OFFER_TUTORING and SEEK_TUTORING use the tutor header. Both keep the same actions, report and unavailable state.
- **Contact (C3)**: «Contactar» stays one request that needs a session; the channel appears only as «Abrir {medio}» after it. No WhatsApp button and no channel on the page before the request.
- **Seller card**: name, avatar and facultad from the notice, with «Ver perfil» to `/usuarios/{username}`. No ratings, sales counts or «verificado» (C2, and the API has none).
- **Similar avisos**: the public listing with `tab=items` and the same category, without the current aviso, at most four, hidden when empty or on error. Photos come only from that public listing.
- **Schedule blocks**: the form composes «Lun y Mié · Tarde · detalle» into the existing `schedule` text and reads it back only when composing the parsed blocks gives the same text. Any other text, including every schedule saved before this change, stays whole in «Detalle del horario» and is saved unchanged; the ficha shows the grid only for parsed text and the plain text otherwise.
- **Photo slots**: a label over a hidden file input fills up to five slots with object URL previews (revoked on removal, intent change and unmount). More than five or a photo over 5 MB shows the existing message and keeps the first five that fit. Choosing photos still replaces the saved ones on save.
- **Temas**: left out. The API has no topics field and the description is not parsed.
- **Tips illustration**: reuse gato-checklist and gato-idea, already registered, so no new asset is added.
- **Accessibility**: chips are native radios and checkboxes with visible focus; every touched target is at least 44px; no 10.5/11px text; secondary text keeps `#5A6178`/`#3D4459`; the availability grid is a table with a label per cell.

## Risks

- Controlled inputs replace uncontrolled ones so the draft survives the section order changing by intent; validation still reads the submitted FormData.
