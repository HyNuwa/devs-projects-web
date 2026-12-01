## Why

`eventos-nucleo` (PR #152) shipped with a list of follow-ups. Several of them are real user-facing defects: shared `?date=` links break on every edit, the month query has no row cap, an edit can overwrite a moderation decision, casos show «Evento» instead of the title, and a set of smaller form and ficha bugs. The design is still fresh, so this is the cheapest moment to fix them.

## What Changes

PR #152 follow-ups are numbered as in its body; «15x» are the user-visible nits of item 15.

- **Fecha links survive edits (6)**: an edit keeps the id of every fecha whose start and end did not change, so a shared `?date=` link keeps pointing to it.
- **Month cap (7)**: `GET /events/month` returns at most 1000 fechas and says when it cut the month; the calendar then shows a note.
- **Edit vs moderation and delete (8, 15l)**: an edit locks the evento row and re-reads its status and deletion under that lock, so it cannot overwrite a moderation decision or resubmit a deleted evento; a delete takes the same lock.
- **Resubmission reason (9)**: a resubmitted evento stores `RESUBMITTED` as its review reason, so Mis envíos and the ficha show why it waits.
- **Cupo (10)**: Spanish messages for the cupo bounds in the API, and the form enforces the same upper bound.
- **Casos label (3)**: casos, the user's moderation history and the Apelaciones tab name an evento by its title.
- **Frontend types (12)**: the edit type includes `RESUBMITTED`.
- **Tests (11, 13, 15 week/weekend)**: duplicate-check concurrency on edits, a component test for the device-facultad fix, a deterministic parallel-resubmission test, and week/weekend tests that do not read the real clock.
- **Nits (15)**: a malformed `?date=` is ignored instead of making the ficha unavailable (15a); concurrent flyer replacements no longer orphan files (15b); a fecha that starts while the edit form is open no longer blocks saving (15c); server refusals are shown without their `field:` prefix (15d); evento search uses one normalisation for title, description and query, and a query with no letters or digits finds nothing (15e); «Abrir en el mapa» includes the universidad (15f); Spanish copy for the resubmit refusal on `/me/submissions/EVENT/:id/resubmit` (15g); «Con costo» needs a price note in the form, and the API refuses a price note on a gratis evento (15h); a rejected author is told to correct and resend, not to appeal (15i); a failed facultad load shows an error with «Reintentar» (15k).
- **Strict booleans**: eventos body booleans (`isFree`, `confirmed`, `removeImages`) use the shared `StrictBoolean()` from #151. They already restore the raw value, so `"false"` is refused today (existing e2e tests for `isFree` and `confirmed`); this is a refactor plus missing e2e tests for `removeImages`. No behavior change.

Product choices made (smallest spec-consistent option):
1. Fecha identity on edit = same start and same end (any change makes a new fecha).
2. Month cap 1000 fechas, ordered by start; the response carries `truncated: true` and the calendar says «Este mes tiene más fechas de las que se pueden mostrar. Usá los filtros para ver menos.»
3. Cupo keeps the current bound (1 to 2147483647, the column range); no new product cap.
4. A search query that normalises to nothing returns no eventos.
5. «Con costo» requires a price note in the form only; the API keeps `isFree: false` without a note as «no especificado» and refuses `priceNote` with `isFree: true`.
6. A malformed `?date=` is treated like an unknown one: the ficha selects the next upcoming fecha.

Out of scope (owner decisions pending): flyer retention after hide or delete (5), casos on deleted content (4), and the CI items (1, 2, 14, 16).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `events/publishing`: fecha identity on edit, edits racing moderation or deletion, cost and cupo rules, refusal wording, resubmission reason, rejected-author copy, facultad load failure, caso label.
- `events/discovery`: month cap, malformed `?date=`, map link with universidad, search normalisation.

## Impact

- Backend: `apps/backend/src/modules/events/**` (service, image service, listing, entries, ficha, DTOs), `modules/moderation/{cases.service,moderation-users.service,appeals-query.service}.ts`, `modules/submissions/submissions.controller.ts`, and their tests.
- Frontend: `apps/frontend/src/components/events/**`, `src/lib/events-client.ts`, `src/types/events.ts`, `components/profile/MySubmissions.tsx`, and their tests.
- API: `GET /events/month` gains `truncated`; the ficha's `faculty` gains `universityName`; `priceNote` with `isFree: true` is refused (400); `GET /events/:id?date=<not a uuid>` answers 200 instead of 400.
- No migration, no new dependency.
