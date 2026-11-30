## Context

See proposal.md for the motivation and scope. The approved screens are in `design/canvas/eventos/`: `generar_eventos.py` holds the listing, month, ficha and Crear evento artboards, and `TIPOS_EV` there holds the tipo colors and icons. The decisions behind this design come from the grilling of 2026-11-18 (Engram topic `openspec/eventos/decisiones*`).

What exists today:
- **Moderation** is already generic per target. `ModerationCase`, `Report` and `ModerationEvent` carry a `targetType` (`ModerationTargetType`: `MATERIAL`, `COURSE_REVIEW`, `EXAM_EXPERIENCE`) plus one nullable FK per target type. Content uses `PublicationStatus` (`PUBLISHED`, `PENDING_REVIEW`, `REJECTED`, `HIDDEN`, `REMOVED`).
- **Avatar storage** is local: `AvatarService` turns uploads into WebP with `sharp` in `public/uploads/avatars`. Material files go through `FileStorageService`, which uses Google Drive or local storage.
- **Modules:** search lives in the backend `discovery` module, and limits use the `rate-limit` module.
- **Frontend:** the Portada is `components/home/PixelNotebookHome.tsx`. «Mis envíos» lives on `/profile/me#mis-envios`. The menu is defined with the app shell (`components/layout`).
- **Change 5b** has a local draft pattern: it is restored once and cleared on logout.

## Goals / Non-Goals

**Goals:**
- Eventos plug into the moderation system as one more target type, with no parallel queue, statuses or report model.
- The data model leaves room for change 6b (organizations, follows, points) without reshaping `events`.

**Non-Goals:**
- Geocoding or maps beyond a search link.
- Reminder or notification delivery.
- Recurrence rules: each fecha is entered explicitly.
- Server-side drafts.
- Image cropping in the browser.

## Decisions

### Data model

- `events`:
  - `id`, `author_id` → users, `faculty_id` → faculties (`ON DELETE RESTRICT`);
  - `title`, `description`, `category` (`EventCategory`: `COMPETITION`, `WORKSHOP`, `TALK`, `INSTITUTIONAL`, `STUDENT_CENTER`, `SPORTS_CULTURE`, `GROUP_TUTORING`);
  - `audience` (`EventAudience`: `FACULTY`, `UNIVERSITY`, `OPEN`), `modality` (`EventModality`: `IN_PERSON`, `VIRTUAL`, `HYBRID`);
  - `place`, `online_url`, `registration_url`, `capacity`, `is_free`, `price_note`;
  - `status` (`PublicationStatus`, defaulting to `PUBLISHED`), `review_reason`, `hidden_at`;
  - `normalized_title`, which holds the title lowercased, without accents, with spaces collapsed, for the duplicate check;
  - `deleted_at` for soft delete, plus `created_at` and `updated_at`.
- `event_dates`:
  - `id`, `event_id` (`ON DELETE CASCADE`), `starts_at` (`timestamptz`, required) and `ends_at` (nullable, after `starts_at` and at most 7 days after it, checked by the API), both in UTC. Every database session runs `SET TIME ZONE 'UTC'` when it connects (not the `options` startup parameter, which a URL can override and poolers refuse), and the API checks `SHOW TimeZone` at boot;
  - an index on `(starts_at)` for the listing and the calendar.
  - The duplicate check uses the earliest `starts_at` of the evento.
- `event_images`: `id`, `event_id` (cascade), `position` from 0 to 2, unique `(event_id, position)`, and `path`.
- `event_interests` and `event_saves`: `(event_id, user_id)` as the primary key, plus `created_at`. Both cascade on the evento's id, but soft delete keeps the rows (see events/interest). A denormalized `interest_count` on `events` keeps Destacado and sorting cheap. It is updated in the same transaction as the toggle.
- **Moderation:**
  - `EVENT` is added to `ModerationTargetType`;
  - nullable `event_id` FKs (`ON DELETE CASCADE`) are added on `ModerationCase` and `Report`, mirroring the existing per-target columns, and their `*_exactly_one_target_check` constraints are rewritten to include `event_id` and an `EVENT` clause;
  - `ModerationEvent` gets a nullable `event_id` **without an FK**, like its other target ids, so the history survives deletion and no cascade hits its append-only trigger. Most history rows have no target (sanciones, role and catálogo events), so it cannot take an «exactly one target» rule. A CHECK on the new column alone keeps it consistent: `(target_type = 'EVENT') = (event_id IS NOT NULL)`, and when `event_id` is set the other three target ids are null. No existing row can fail it;
  - appeals reach the evento through their caso.
- **Why one `events` row with N `event_dates`** instead of one row per fecha: one ficha, one flyer set and one interest count, which 6b's `HOST` threshold needs. The listing simply unnests the dates.

### Upcoming fechas

A fecha is upcoming when `coalesce(ends_at, starts_at + interval '3 hours') > now()`. The 3-hour grace for fechas without an end is an assumption: most eventos last a couple of hours, and a fecha should not vanish the minute it starts. Time-of-day rules (Horario, Esta semana, Fin de semana and the calendar days) are computed in `America/Argentina/Jujuy`, so they never depend on the server's zone.

### Listing query

One query over `event_dates` joined to public `events`. It filters on the visibility rule of the shared publication status, plus `deleted_at is null` and the filters from the URL. It orders by `(viewer facultad first, starts_at, event_date.id)`, with keyset pagination on that tuple and pages of 20. The viewer's facultades come from their carreras when signed in, or from the facultad slug the client sends for «¿Qué estudiás?». The Destacado is a separate query that picks the evento with the highest `interest_count` among those with a fecha in `[now, now + 7 days)`, ties going to the earliest fecha.

### Images

Images reuse the avatar approach rather than `FileStorageService`, because flyers are small, public and never previewed as documents. An `EventImageService` uses `sharp` to resize each upload to 1080×1350 (`fit: cover`, centered) as WebP at quality 82, under `public/uploads/events/<eventId>/<position>-<random>.webp`.
- **Validation:** multer enforces the 5 MB limit and the mime types. `sharp().metadata()` must succeed, or the whole request fails with nothing written.
- **Transport:** `POST /events` accepts `application/json` (an evento without images) or `multipart/form-data` with a `payload` part holding the same JSON and up to 3 `images` parts in order. The payload is parsed as JSON and validated by the same DTO, so booleans and arrays keep their JSON types, and the evento and its images are written together or not at all. `PATCH /events/:id` (task 2.5) uses the same shape.
- **Replacing images on edit** writes the new files first and then deletes the old ones, so a failed edit never leaves an evento without its images.

### Checks and revisión previa

- **Rate limit:** 5 creations per account per rolling 24 hours, counted from `events.created_at`. This follows the per-account count that materials use, not the IP-based `rate-limit` guard.
- **Duplicates:** a match on the same author, `normalized_title` and earliest `starts_at` among non-deleted eventos in `PUBLISHED`, `PENDING_REVIEW` or `HIDDEN`. The response is 409 with the existing evento's id.
- **URL shorteners:** a fixed host list in code (`bit.ly`, `tinyurl.com`, `cutt.ly`, `goo.gl`, `t.co`, `is.gd`, `ow.ly`, `rb.gy`, `shorturl.at`), matched on the URL's hostname or any subdomain of it (`www.bit.ly` matches, `bit.ly.example.com` does not).
- **Input guards beyond the spec:** `POST /events` requires `confirmed: true`, refuses fechas without a time zone so a time never depends on the server's zone, and limits the place to 200 characters, the column size.
- **Revisión previa** reuses the shared account conditions from the publication service, and adds two:
  - «2 or more of this author's eventos `REMOVED`»;
  - «a link through a shortener».

  The reason codes are added to the existing set, so «Mis envíos» and the confirmation reuse their wording.

### Facultad of an evento caso

The scope lookup that today resolves a caso's facultad through its materia gains a branch for `EVENT`, which resolves through `events.faculty_id`. Because it is read at query time (moderation/scope), editing an evento's facultad moves its open caso, as the spec says.

### Frontend

- `/eventos`, `/eventos/calendario` and `/eventos/[id]` live in the `(site)` shell. `/eventos/nuevo` and `/eventos/[id]/editar` live in `(focus)`, like the reseña forms.
- The filters live in `searchParams`.
- The generated cover is a component (title on the tipo color, from `TIPOS_EV`), never a stored file.
- The draft goes in `localStorage` under a per-user key and follows the 5b pattern: restored once, and cleared on publish and logout.
- Compartir uses `navigator.share` when it exists, and otherwise `navigator.clipboard.writeText` with a toast.
- «Abrir en el mapa» links to `https://www.google.com/maps/search/?api=1&query=<place, facultad, universidad>`.
- The menu gains Eventos. The bottom bar is unchanged.

### Testing

- **Backend:** Vitest e2e in `apps/backend/test/events-*.e2e.test.ts` on `devs_project_e2e` for the API rules, Vitest unit tests for the pure helpers (title normalization, upcoming rule, Horario buckets, shortener match), and a migration test following `vitest.migration.config.ts`.
- **Frontend:** Vitest + Testing Library for forms and components.
- **UI:** a few `e2e` UI tests in `tests/eventos.e2e.ts` (publish → listing → ficha, Me interesa, a filter), following `docs/agents/e2e.md`. They use deterministic steps only.

## Risks / Trade-offs

- **Listing order by «viewer facultad first» makes the keyset depend on the viewer** → the cursor carries the `facultyFirst` flag and the tuple, and is valid only for the same viewer and filters, so the client restarts on a filter change.
- **`interest_count` can drift from `event_interests`** → it is updated only inside the toggle transaction, and a test asserts that both match after concurrent toggles.
- **Local image storage does not scale across several servers** → this is accepted, as with avatars today. The path is behind `EventImageService`, so it can move to object storage later.
- **The hostname shortener list is incomplete by nature** → it is a revisión previa signal, not a block, and reportes cover the rest.
- **A hidden evento past 7 days reappears** (shared rule), which could re-show a scam evento → this is accepted for consistency, and Vencidos already surfaces those casos.
- **Times near midnight are bucketed by the Jujuy zone** → the helpers are unit-tested at 23:59 and 00:00 boundaries.

## Migration Plan

1. A single additive migration: new enums, the five tables, the `EVENT` enum value, the `event_id` columns, and the extended CHECK constraints on cases, reports and moderation events.
2. A rollback script, `openspec/changes/eventos-nucleo/rollback.sql`. It aborts if any evento exists, then drops the columns, tables and enum values. Postgres cannot drop an enum value directly, so the script recreates `ModerationTargetType`.
3. The migration is applied to `devs_project_e2e` by the test setup. It is applied to dev only with the user's explicit OK.

## Open Questions

- The exact pixel layout of the Portada block on mobile can follow the canvas «Mobile» page during implementation, without changing the specs.
