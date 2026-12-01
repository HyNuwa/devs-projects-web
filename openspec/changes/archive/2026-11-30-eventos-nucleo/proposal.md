## Why

Students learn about charlas, talleres, competencias and fechas de la facultad through scattered flyers and group chats, and DevsProject has no place for them. The Eventos page is designed and approved in the canvas (`design/canvas/eventos/`). This change builds its core, so any student can publish an evento for the community. Verified organizers come later, in change 6b.

## What Changes

- **New `Evento`**, signed by the account that publishes it and never anonymous. It has:
  - a title, a description and a tipo, which is one of 7 fixed categories;
  - a facultad and an audiencia (facultad, universidad or abierto);
  - a modalidad, a place, and optional online and registration links (https only);
  - an optional informative cupo, «gratis» or a short price note;
  - 1 to 10 fechas;
  - up to 3 flyers, stored locally as 4:5 WebP. Without a flyer, the interface draws a cover from the title and the tipo's color.
- **Publishing an evento** at `/eventos/nuevo`, plus editing and soft-deleting it. A local draft is kept in the browser, and a required check says the evento is real and university-related.
- **Automatic checks:**
  - at most 5 new eventos per account per day;
  - a duplicate (same account, same normalized title, same first fecha) is blocked;
  - images must be valid;
  - a link through a URL shortener sends the evento to revisión previa.
- **Eventos join the existing moderation system:**
  - they use the shared publication status, reportes, casos, ocultamiento preventivo, retiro, restauración and apelación;
  - revisión previa follows the shared conditions, plus an author with 2 or more eventos retirados;
  - casos about an evento belong to the evento's facultad.
- **Discovery:**
  - `/eventos` lists upcoming fechas across the universidad, with the viewer's facultad first. Its filters are Mi facultad, Esta semana, Fin de semana, Tipo, Horario, Gratis, Guardados and a «Me interesan» tab;
  - a Destacado shows the most-marked evento of the next 7 days;
  - `/eventos/calendario` shows a month view, and `/eventos/[id]` the ficha, with «Esta fecha», «Otras fechas», «Ya pasó» for past eventos, Compartir and «Abrir en el mapa»;
  - search (`/buscar`) shows upcoming eventos as a group;
  - the Portada gets a «Próximamente en la FI» block.
- **Me interesa and Guardar.** Me interesa is a public count that never shows who marked it, and an author cannot mark their own evento. Guardar is a private bookmark.
- **Navigation:** the menu gains Eventos, after Experiencias. The mobile bottom bar does not change.
- **Mis envíos** lists the author's own eventos with their status and an edit link.
- **Out of scope:**
  - verified organizers, members, the backing label, following organizers, and points and the `HOST` badge (change 6b);
  - reminders (they need a notifications change);
  - the Mochila block (the Mochila does not exist yet);
  - in-browser flyer cropping and server-side drafts.

## Capabilities

### New Capabilities

- `events/publishing`: the Evento model and its fechas and flyers; creating, editing and deleting an evento; automatic checks; event-specific revisión previa conditions; and the author's eventos in Mis envíos.
- `events/discovery`: the `/eventos` listing and its filters, the Destacado, the month view, the ficha, eventos in search and the Portada block.
- `events/interest`: Me interesa and Guardar.

### Modified Capabilities

- `frontend/app-shell`: «Primary menu destinations» adds Eventos and keeps Clasificados hidden.
- `moderation/publication`:
  - «Shared publication status» covers eventos;
  - «Revisión previa for risky accounts» lets other capabilities add conditions;
  - «Contributors are told the publication rules» lets `/normas` describe eventos and says the evento form states the rules.
- `moderation/cases`: «Reporting published content» covers eventos.
- `moderation/scope`: «Facultad of a caso» takes an evento's facultad from the evento itself.

## Impact

- **Database:** a migration adds `events`, `event_dates`, `event_images`, `event_interests` and `event_saves`, the `EventCategory`, `EventModality` and `EventAudience` enums, `EVENT` in `ModerationTargetType`, and nullable `event_id` columns on casos, reportes, appeals and the history. These are additive changes only, with a rollback script.
- **Backend:**
  - a new `events` module with public reads, authenticated writes, image upload via `sharp` to `public/uploads/events/`, and rate limits;
  - moderation services extended for the `EVENT` target;
  - search extended.
- **Frontend:**
  - new routes `/eventos`, `/eventos/calendario`, `/eventos/[id]`, and `/eventos/nuevo` and `/eventos/[id]/editar` in the `(focus)` shell;
  - a Portada block, a menu item, «Mis envíos» rows and a search group;
  - Normas copy.
- **Docs:** `CONTEXT.md` (already updated with the evento terms), `README_MODERACION.md` (§3.1 and §3.2), `README_DATABASE.md`, `README_FRONTEND.md` and the status row in `README_PROJECT_MANAGEMENT.md`.
- **Tests:**
  - backend Vitest unit and e2e on `devs_project_e2e`;
  - frontend Vitest;
  - UI tests with `e2e` in `tests/eventos*.e2e.ts`, per `docs/agents/e2e.md`.
