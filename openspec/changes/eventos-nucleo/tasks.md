Test-first throughout: for each task, write or extend the tests, see them fail for the right reason, implement, and see them pass. Backend e2e tests run on `devs_project_e2e`. UI tests follow `docs/agents/e2e.md`.

## 1. Data model

- [x] 1.1 Write a Vitest migration test (`vitest.migration.config.ts`) for `eventos_nucleo`. It checks:
  - the `events`, `event_dates`, `event_images`, `event_interests` and `event_saves` tables, with their keys, FKs and cascades (design «Data model»);
  - the `EventCategory`, `EventAudience` and `EventModality` enums;
  - `EVENT` in `ModerationTargetType`;
  - the `event_id` FKs on `ModerationCase` and `Report`, with their CHECK constraints accepting exactly one target;
  - `ModerationEvent.event_id` with no FK, and a CHECK that ties it to `target_type = 'EVENT'` and clears the other target ids (design «Data model»);
  - that existing casos, reportes and history rows keep every value.

  Add the Prisma models and the migration. Verify the test passes and that `prisma migrate deploy` applies on `devs_project_e2e`.
- [x] 1.2 Write `openspec/changes/eventos-nucleo/rollback.sql`: it aborts when any evento exists, drops the new columns and tables, and recreates `ModerationTargetType` without `EVENT`. Verify it on a scratch copy of `devs_project_e2e`: it applies cleanly after the migration, and a re-run of the migration succeeds.

## 2. Publishing API

- [x] 2.1 Write Vitest unit tests for the pure helpers:
  - title normalization (case, accents, repeated spaces);
  - the upcoming rule (end, or start + 3 h);
  - Horario buckets at 12:59, 13:00, 18:59 and 19:00 in `America/Argentina/Jujuy`;
  - Esta semana and Fin de semana bounds around midnight;
  - shortener hostname matching (`bit.ly` matches, `bit.ly.example.com` does not).

  Implement the helpers. Verify the tests pass.
- [x] 2.2 Write e2e tests for `POST /events`, covering every scenario of events/publishing «What an evento holds», «An evento is always signed» and «Publishing an evento»:
  - title and description limits;
  - a required tipo and a valid facultad;
  - place required unless Virtual;
  - `https` links only;
  - 1–10 fechas, future and less than a year away;
  - end after start;
  - a silenced account is refused;
  - a signed-out request is refused.

  Implement the `events` module, DTOs and service. Verify the tests pass.
- [x] 2.3 Write e2e tests for images, covering events/publishing «Flyers»:
  - up to 3 images;
  - 5 MB and mime limits;
  - a text file renamed `.png` refused with nothing stored;
  - stored files are 4:5 WebP;
  - the order is kept, with the first one as the cover;
  - an edit that replaces images keeps the old ones until the new ones are written.

  Implement `EventImageService`. Verify the tests pass.
- [x] 2.4 Write e2e tests for events/publishing «Automatic checks before publishing an evento» and «Revisión previa for eventos»:
  - the 6th creation in 24 h is refused with the retry time, and edits do not count;
  - the duplicate rule is refused with the existing id, while a different first fecha or a deleted duplicate is accepted;
  - a new or unverified account, or one with a retiro in the last 90 days, goes to `PENDING_REVIEW` with its reason;
  - 2 or more eventos `REMOVED` goes to `PENDING_REVIEW`;
  - a shortened link goes to `PENDING_REVIEW`.

  Implement them. Verify the tests pass.
- [x] 2.5 Write e2e tests for `PATCH /events/:id` and `DELETE /events/:id`, covering «Editing an evento» and «Deleting an evento»:
  - only the author edits or deletes;
  - an edit keeps `PUBLISHED`, unless the account meets a condition or the edit adds a shortened link;
  - an edit does not change `interest_count`;
  - past fechas may stay;
  - a delete hides the evento everywhere, its ficha answers 404, and its casos and history still reference it.

  Implement them. Verify the tests pass.
- [x] 2.6 Write e2e tests for the author's eventos in the Mis envíos data, covering «Authors manage their eventos in Mis envíos»: each evento's first upcoming fecha, status with reason, Me interesa count, and deleted ones absent. Implement it. Verify the tests pass.

## 3. Moderation integration

- [x] 3.1 Write e2e tests for reporting an evento, covering moderation/cases «Reporting published content»:
  - the same reasons, with «no relacionado con la vida universitaria» as the evento label;
  - a report joins or opens one caso;
  - own, non-public and second reports are refused;
  - ocultamiento preventivo applies on the shared thresholds.

  Implement the `EVENT` target in the reports and cases services. Verify the tests pass.
- [x] 3.2 Write e2e tests for moderation/scope «Facultad of a caso» for eventos:
  - an FI moderator sees an FI evento caso, and an FCE moderator does not;
  - editing the evento's facultad moves the open caso;
  - admins see all of them.

  Also cover moderation decisions on an evento caso:
  - retiro, restore, approve and reject of revisión previa;
  - an appeal of a retiro from Mis envíos;
  - each recorded in the history.

  Implement them. Verify the tests pass.
- [x] 3.3 Write a test that the Casos API returns an evento caso with cover, title, tipo, facultad, every fecha, place, links and author, covering events/publishing «Evento casos in the moderation panel». Implement it. Verify the test passes.

## 4. Discovery and interest API

- [x] 4.1 Write e2e tests for the listing endpoint, covering events/discovery «Only public eventos are shown», «Eventos listing» and «Listing filters»:
  - one entry per upcoming fecha, in start order;
  - the viewer's facultad first, and «Facultad cercana» for the rest;
  - the facultad comes from the viewer's carreras, or from the device's facultad parameter;
  - each filter and combinations of them;
  - Mi facultad combined with audiencia;
  - Guardados and «Me interesan» refused without a session;
  - keyset pagination with no gaps or repeats across pages;
  - non-public and deleted eventos absent.

  Implement it. Verify the tests pass.
- [x] 4.2 Write e2e tests for the Destacado (most interest in the next 7 days, ties to the earliest fecha, none when empty) and for the month endpoint (the fechas of a given month, with the filters applied). Implement them. Verify the tests pass.
- [x] 4.3 Write e2e tests for the ficha endpoint, covering events/discovery «Ficha of an evento»:
  - every field;
  - the selected fecha and the other upcoming ones;
  - a past evento still readable with a «ya pasó» flag;
  - non-public eventos 404 for everyone but the author.

  Implement it. Verify the tests pass.
- [x] 4.4 Write e2e tests for events/interest:
  - mark and unmark are idempotent;
  - the count matches the rows after 10 concurrent toggles from different accounts;
  - an author marking their own evento is refused;
  - marking a fully past evento is refused;
  - no response lists who marked;
  - saving does not change the count;
  - marks are kept through a retiro and restore, and not counted while the evento is not public.

  Implement them. Verify the tests pass.
- [x] 4.5 Write e2e tests that search returns upcoming public eventos matching the title or description as their own group, and never past ones (events/discovery «Eventos in search»), and for the Portada data (up to 3 upcoming eventos of the viewer's facultad or the universidad). Implement them in the `discovery` module. Verify the tests pass.

## 5. Publishing interface

- [x] 5.1 Write Vitest tests for the Crear evento form at `/eventos/nuevo`:
  - every field and its validation message;
  - adding and removing fechas, up to 10;
  - modalidad hiding the place for Virtual;
  - up to 3 images, with the first as the cover and a preview;
  - the required confirmation;
  - the immediate-publication text and the `/normas` link;
  - the revisión previa confirmation with its reason;
  - the duplicate refusal linking to the existing evento;
  - a signed-out visitor sent to sign in and back.

  Build it in the `(focus)` shell following the canvas «Crear evento». Verify the tests pass.
- [x] 5.2 Write Vitest tests for the local draft: saved, offered once on return, and cleared on publish and on logout, so another account on the same device sees none. Implement it following the change 5b pattern. Verify the tests pass.
- [x] 5.3 Write Vitest tests for `/eventos/[id]/editar` (prefilled, saves, refuses for non-authors) and for delete with confirmation. Also cover the Mis envíos rows for eventos: status with reason, first fecha, count, edit link and «Apelar» on a retiro. Implement them. Verify the tests pass.
- [x] 5.4 Update `/normas` with the eventos rules, per moderation/publication «Contributors are told the publication rules». Extend its test: the eventos section is present, and there is no Clasificados or verified-organizers section. Verify the test passes.

## 6. Discovery interface

- [x] 6.1 Write Vitest tests for the generated cover (title on the tipo color for each of the 7 tipos) and for the evento card (cover, title, tipo, facultad, fecha, place or «Virtual», count, «Gratis», «Facultad cercana»). Implement them from the canvas. Verify the tests pass.
- [x] 6.2 Write Vitest tests for `/eventos`:
  - the Destacado;
  - filters kept in the URL;
  - Mi facultad hidden without a facultad;
  - Guardados and «Me interesan» asking for sign-in;
  - the empty state with clear-filters;
  - load more.

  Implement them. Verify the tests pass.
- [x] 6.3 Write Vitest tests for `/eventos/calendario`: the month grid, previous and next, 2 titles per day plus «Ver todo el día», past days dimmed, and filters applied. Implement it. Verify the tests pass.
- [x] 6.4 Write Vitest tests for `/eventos/[id]`:
  - flyers;
  - «Esta fecha» and «Otras fechas»;
  - «Ya pasó» without «Inscribirme»;
  - «Inscribirme» only with a link, opening a new tab;
  - the informative cupo;
  - «Abrir en el mapa» URL;
  - «Quién organiza» linking to the profile with «Publicado por la comunidad»;
  - Me interesa and Guardar toggles, hidden from the author;
  - Compartir using the share sheet or copy-link with a confirmation;
  - Reportar with the evento reason label.

  Implement it. Verify the tests pass.
- [x] 6.5 Write Vitest tests for:
  - the menu: Inicio · Materias · Experiencias · Eventos, current destination on `/eventos/*`, no Eventos in the bottom bar, no Clasificados;
  - the Eventos group in search results;
  - the Portada block (up to 3, named after the facultad, hidden when empty).

  Implement them. Verify the tests pass.
- [x] 6.6 Write a Vitest test for the evento caso preview in the moderation panel (cover, title, fechas, place, links as text, author). Implement it. Verify the test passes.

## 7. UI end-to-end tests and docs

- [x] 7.1 Write `tests/eventos.e2e.ts` with the `e2e` library and deterministic steps only:
  - an established student publishes an evento and finds it in the listing and its ficha;
  - a second student marks Me interesa, and the count rises;
  - the Fin de semana filter;
  - the author edits the place.

  Seed through the guarded `_e2e` support. Verify `npx e2e run tests/eventos.e2e.ts` passes, and no server is left on ports 3100 or 3101.
- [x] 7.2 Update the docs:
  - `docs/README_MODERACION.md`: an Eventos line in §3.2, the §3.1 row, and a note that §10 arrives in 6b;
  - `docs/README_DATABASE.md`: the new tables and the rollback;
  - `docs/README_FRONTEND.md`: the routes;
  - `docs/README_PROJECT_MANAGEMENT.md`: Eventos núcleo in progress, and 6b Organizadores pending.

  Verify the links resolve and the docs match the specs.

## 8. Verification

- [x] 8.1 Through a Devin worker, run backend and frontend lint, typecheck, build and test suites, with logs in `.audit-logs/`. Run the backend e2e suite in two batches, plus the migration suite and `npx e2e run`. Verify everything is green except the known pre-existing failures: the two tsc errors and the five lint warnings.
- [x] 8.2 In the running app at 390 px and 1440 px:
  - publish an evento with two fechas and a flyer;
  - see both fechas in the listing and the calendar;
  - open the ficha from the second fecha;
  - mark Me interesa from another account;
  - report it, and see the caso as an FI moderator.

  Verify each step behaves as the specs say.
- [x] 8.3 Run `graphify update .` and `openspec validate eventos-nucleo --strict`. Verify both succeed.

## 9. Code review

- [x] 9.1 Review the change with a fresh read-only reviewer (Devin on Fable 5.2, `git diff <branch point>...HEAD`), triage, fix the confirmed findings and re-review the fixes. Record the outcome here.
- [x] 9.2 Fix the 8 should-fix findings of the pre-merge review of PR #152 (owner-approved), test-first, and re-review them. Record the outcome here.

## Verification evidence

### Task 6.5

- Implemented the menu destination, separate Eventos groups in search and suggestions, and the faculty-aware Portada block. The mobile bottom bar remains unchanged.
- Fixed stale Portada results across authentication changes by adding `viewerId` to the fetch effect dependencies; retained cancellation of superseded responses. Real-store tests cover sign-in, sign-out with and without loaded carreras, and a late old-viewer response.
- Preserved RED: `.audit-logs/eventos-g65-fix-1b-red.xml` (10 tests: 3 failed, 7 passed). GREEN: `eventos-g65-fix-1b-green.xml` (173 passed). Regression: `eventos-g65-fix-1b-regression.xml` (872 passed).
- After final formatting, an independent verifier used an isolated baseline-1193c53 snapshot plus the 19 intended files: `eventos-g65-independent-focused.xml` (47 files, 421 passed) and `eventos-g65-independent-regression.xml` (98 files, 872 passed), with no failures or errors. Its typecheck passed; the parent also reran the frontend typecheck. All 19 candidate hashes matched the live workspace and the verified snapshot.
- Independent comparison found the shared listing/calendar viewer resolution and URL-filter behavior unchanged. Risk: item 3 (shared viewer helper extraction); independent verification passed. Native assessment/consent is recorded separately after the work-unit commit.
- Follow-ups, not acceptance blockers: the UI cap uses `slice(0, 3)` but has no over-limit response fixture; `/buscar` can show the existing material-only no-match message above a non-empty Eventos group. Full-feature verification and review remain in groups 8 and 9.

### Task 6.6

- Added the EVENT caso preview, null-subject queue/detail handling, and university-life report labels using existing helpers. Preserved legacy material/reseña/experiencia previews, anonymity, author reveal, conflict restrictions, and decisions.
- Preserved RED: `.audit-logs/eventos-g66-red.xml` (74 recorded cases, 5 failures including the missing-module synthetic case). Post-normalization focused GREEN: `eventos-g66-green-2.xml` (79 passed).
- Independent final-candidate proof on an isolated baseline-5980a2a snapshot: `eventos-g66-independent-focused.xml` (8 files, 79 passed), `eventos-g66-independent-regression.xml` (116 files, 987 passed), and clean frontend typecheck. All five candidate source/test hashes matched the verified snapshot and transfer destination.
- Owner-authorized continuation uses a separate local worktree and branch at the same baseline to preserve the original checkout, HEAD, index, user files, and unresolved 6.5 native transaction. Only the five verified files were transferred; no source bytes were changed. Local dependencies were installed offline from cache with a frozen lockfile and scripts disabled; normal Husky wrappers were materialized from that isolated installation without changing Git configuration.
- Parent checks in the continuation worktree: clean frontend typecheck and check-only Prettier. Risk: item 3 (shared moderation types/rendering); independent legacy-invariant verification passed. Native assessment and any candidate consent apply separately to this work unit, not to the unresolved 6.5 transaction.
- Nonblocking follow-ups: no explicit different-end-day test; fecha ordering follows the backend contract; the visible author's existing contribution counter still counts published materials. Full-feature verification and review remain in groups 8 and 9.

### Task 7.2

- Updated the four docs named by the task: README_MODERACION §3.1 row, §3.2 Eventos checks and the §10 note that organizers arrive in 6b; README_DATABASE models, enums, the five new tables and the rollback; README_FRONTEND the four eventos routes with the URL parameters the code reads; README_PROJECT_MANAGEMENT «Eventos núcleo» in progress and «Organizadores de eventos (6b)» pending.
- So the docs match the specs, also corrected three stale lines in README_MODERACION: §2 no longer says eventos do not exist, §3.3 uses the author (not an organizer) and adds the URL-shortener condition (events/publishing «Revisión previa for eventos»), and §8.1 states that an evento caso belongs to the evento's facultad (moderation/scope «Facultad of a caso»).
- Link check of the added links: `.audit-logs/eventos-g72-links.log` (1 checked, 0 unresolved). Prettier `--check` flags all four files, which it already did before the edits (`.audit-logs/eventos-g72-prettier-before.log`); no whole-file reformat. Claims spot-checked against events/publishing (rate, flyers, shorteners, revisión previa) and moderation/scope.
- Follow-ups, not blockers: README_DATABASE «Migraciones» stops at the 2026-08 migrations; the proposal says appeals get `event_id`, while the migration and design route appeals through the caso (the docs follow the code). Task 7.1 has not passed yet; this entry claims nothing about it.

### Task 7.1

- Four cases in `tests/eventos.e2e.ts` (publish and find in listing and ficha, second student marks Me interesa, Fin de semana, author edits the place) plus the two sign-in setups. Fixtures in `tests/support/eventos-e2e.ts` are create-only, fail closed on duplicates (so each run needs a fresh `_e2e` database), seed through the guarded `_e2e` support, use the exact Monday 00:00 Jujuy boundary, and delete their eventos after each test. `e2e.config.ts` declares the two accounts and inherits `NEXT_FONT_GOOGLE_MOCKED_RESPONSES` (owner-authorized, E2E-only).
- Real run, owner-authorized isolated runtime: a fresh PostgreSQL 17 cluster on 127.0.0.1:55479 (session TimeZone UTC), database `eventos_run_e2e` migrated with `prisma migrate deploy`; Prisma 7.8.0 schema engine (revision 3c6e1927…, both sha256 verified) via `PRISMA_SCHEMA_ENGINE_BINARY`; synthetic ignored `apps/backend/.env`; offline fonts through a mock module plus a loopback-only placeholder font server outside the repo. All torn down after.
- `npx --offline e2e run tests/eventos.e2e.ts`: 6 passed, exit 0 (`.audit-logs/eventos-g71-run4.log`). Listeners during the run: 127.0.0.1:3100 and 127.0.0.1:3101 only (`eventos-g71-listeners-run4.log`); nothing listening on 3100/3101 afterwards. Persisted effects are asserted in the tests against the database (stored evento and fecha, interest count and marks, edited place); after the run only the 3 seeded accounts remain (`eventos-g71-db-after-run4.log`).
- Earlier runs kept as diagnostics: run 1 (`eventos-g71-run1-first-diagnostic.log`) never reached the app because Turbopack fetches mocked font files over HTTP; run 2 failed on `check()` of the `sr-only` radios, fixed by tapping the visible chip inside its fieldset and asserting `toBeChecked()`; run 3 read stored times 3 hours early because the cluster session was America/Buenos_Aires.
- Follow-up, not a blocker: the test-support Prisma client (`tests/support/seed-e2e.ts`) does not force `TimeZone=UTC` as the backend does (`apps/backend/src/prisma/database-session.ts`), so the stored-time assertion fails on a non-UTC Postgres server.

### Task 8.1

- Ran through Devin workers on an owner-authorized throwaway PostgreSQL 17 cluster (127.0.0.1:55479, builtin C.UTF-8 locale, TimeZone UTC, synthetic ignored `apps/backend/.env`), with a fail-closed guard before every command that creates, migrates or deletes data: it checks that every resolvable database URL, including the derived `_e2e` one, points at that cluster. Every guard passed (`.audit-logs/eventos-g81-guard.log`, `eventos-g81b-guard.log`, `eventos-g81c-guard.log`). No repo file changed.
- Backend: eslint 0 problems; tsc exactly the 2 known errors (`review-fixes.test.ts(230,27)`, `history-anonymity.e2e.test.ts(116,40)`); `nest build` clean; Jest 40 suites, 335 tests; Vitest 52 files, 461 tests; Vitest e2e batch 1 44 files, 554 tests (`eventos-g81b-be-e2e-batch1.log`), batch 2 44 files, 303 tests; Jest e2e 2 tests.
- Frontend: eslint exactly the 5 known warnings; tsc 0 errors; Vitest 120 files, 1017 tests; `next build` 38/38 pages.
- UI: `npx e2e run` 3 files, 12 tests passed on a fresh `_e2e` database (`eventos-g81c-ui-e2e.log`, rerun by the orchestrator); 3100/3101 free before and after.
- Migration suite: 64/66 on PostgreSQL 17 (`eventos-g81-be-migration.log`, `eventos-g81b-be-migration.log`); `institutions.migration.test.ts:299` and `moderator-scopes.migration.test.ts:155` expect SQLSTATE 23001 and PostgreSQL 17 returns 23503. On a throwaway PostgreSQL 18.1 cluster the full suite passes 66/66 (`eventos-g81-pg18-migration.log`); the orchestrator ran that command itself because Devin smart mode rejected it, after its guard passed. These expectations come from 9e1f6ab (2026-11-18, before eventos) and are server-version dependent; accepted as pre-existing by owner decision, tests unchanged.
- Environment findings fixed outside the repo: the `C` locale does not case-fold non-ASCII (failed `experiences-related` until the cluster used C.UTF-8); `next build` right before `next dev` left `/auth/login` 404 (cleared the ignored `.next`); the first cold compile can exceed the scaffold test timeout.
- Follow-ups: pin the target Postgres version (or accept 23001|23503) in the two migration tests; the test-support Prisma client (`tests/support/seed-e2e.ts`) does not force `TimeZone=UTC` like the backend.

### Task 8.2

- Ran on a separate guarded throwaway database (`manual_check_e2e` on the 127.0.0.1:55479 cluster, demo seed: `user` as the established author, `lucia.p` as the second student, `moderator` with FI scope), apps on 127.0.0.1:3100/3101 only (`.audit-logs/eventos-g82-listeners.log`), driven with Chrome DevTools in isolated contexts per account. Screenshots: `.audit-logs/eventos-g82-*.png`.
- At 390 px the author published «Charla de prueba 8.2 con flyer» with fechas 3 Dec 18:00 and 10 Dec 19:30 and a synthetic PNG flyer; it published at once, the flyer was stored as a 1080x1350 (4:5) image, and the database holds 2 fechas and 1 image (`eventos-g82-db-check.log`).
- Listing (390 and 1440 px): one entry per fecha, each linking its own `?date=` (the first fecha also as the Destacado). Calendar December 2026 (390 and 1440 px): the evento on 3 and 10 December. Opening the 10 December entry shows «Esta fecha» Thursday 10 December 19:30 and «Otras fechas» Thursday 3 December 18:00.
- At 1440 px `lucia.p` marked Me interesa: the button became pressed and the count went from 0 to 1 interesado (stored `interest_count` 1). The same account reported it as «Información posiblemente engañosa»; the database has the report on an OPEN REPORTS caso for the evento.
- The FI moderator («Tu rol: moderación · FI UNJU») sees the caso under Reportados at 1440 and 390 px. Its preview shows the cover, title, tipo, facultad, both fechas, place, description, the report and the author (@user). The evento had no links, so «links as text» was not exercised here (covered by 6.6 tests). No horizontal overflow on any checked page at 390 px.
- Follow-up, not a spec deviation: the Casos queue row for an evento reads «Evento · 1 reporte» without the evento title, while material rows show their title.
- Note: the e2e MCP refuses uploads outside its project root, so the browser steps used Chrome DevTools; `sr-only` radios also need a click on their visible label there.

### Task 8.3

- `openspec validate eventos-nucleo --strict`: «Change 'eventos-nucleo' is valid» (`.audit-logs/eventos-g83-openspec-validate.log`). `graphify update .`: exit 0, graph updated in the ignored `graphify-out/` (`eventos-g83-graphify.log`).
- Group 8 runtime torn down: both clusters stopped and deleted, synthetic `.env`, password and env scripts removed, font server and apps stopped; ports 3100, 3101, 55479, 55480 and 55481 free.

### Task 9.1

- Review: Devin on Fable 5.2, read-only, over `git diff 61d3c7a...af14229`; 11 findings. The tree hash was unchanged before and after the reviewer run, and again around the re-review.
- Fixed, test-first, through Devin workers; the orchestrator ran the database suites on an owner-authorized throwaway PostgreSQL 17 cluster (127.0.0.1:55479, builtin C.UTF-8, TimeZone UTC, synthetic ignored `apps/backend/.env`), with the fail-closed guard passing before every suite (`.audit-logs/eventos-91-guard.log`):
  - A rejected evento could be neither edited nor resubmitted (`CONTEXT.md` «Rechazo en revisión previa»: "its author can correct and resubmit it"). Saving an edit now resubmits it: `PENDING_REVIEW`, a new PRIOR_REVIEW caso and a `RESUBMITTED` moderation event; Mis envíos («Editar y reenviar») and the edit page allow it; a retirado evento still cannot be edited (`d7654ce`).
  - The 5-per-day limit and the duplicate check were not atomic. Creation, its checks and edits now run under a per-author `pg_advisory_xact_lock`, and an edit re-reads the status under it, answering 409 `EVENT_CHANGED` if it changed, so a double resubmission cannot open two casos (`d7654ce`).
  - A cupo above 2147483647 and ISO week or ordinal date-times reached the database; both now answer 400 (`6f23eb2`).
  - A signed-in viewer without carreras ignored the device facultad (events/discovery «Eventos listing»); the frontend now sends it (`4fea65a`).
- RED on the original source: 7 new backend tests failed (`eventos-91-red.log`), plus the parallel-resubmission test without its status re-read (`eventos-91b-red.log`); the new frontend tests failed first in the workers' runs. GREEN: 167/167 and 48/48 in the changed e2e files (`eventos-91-green.log`, `eventos-91b-green.log`); full backend e2e batch 1 562/562 and batch 2 303/303 (`eventos-91-be-e2e-batch1.log`, `-batch2.log`); every eventos e2e file after the last fix 349/349 (`eventos-91b-events-e2e.log`); frontend events and profile 213/213 (`eventos-91b-fe.log`); backend tsc only the 2 known errors, eslint and prettier clean on changed files (`eventos-91-fix-*.log`, `eventos-91b-fix-*.log`).
- An edit of a PUBLISHED evento with an open REPORTS caso that sent it to revisión previa left that caso undecidable (moderation/cases: the report "joins the evento's open caso"; events/publishing: "The decisions available SHALL be the same as for any caso."). Owner decision: refuse it. Such an edit now answers 409 `EVENT_UNDER_REPORT` until moderation decides, under the author lock and the same per-evento lock report filing takes; other edits still go through (`ae7cd76`). RED: 1 failed (`eventos-91c-red.log`); GREEN: every eventos e2e file 352/352 (`eventos-91c-events-e2e.log`), `EditEventForm` 20/20 (`eventos-91c-fe.log`; the frontend already showed the server message, so its test passed first). Reviewed by the orchestrator: 15 lines, no lock-order cycle (only report filing takes that lock, and it takes no author lock).
- Re-review of `af14229..d7654ce` (Fable 5.2, read-only): all 4 fixes FIXED; 5 new non-blocking findings, kept as follow-ups below.
- Dropped: `rollback.sql` has no automated test (it was verified by hand in 1.2 and is not runtime code of the change).
- Follow-ups from the review: a deleted evento leaves its open casos undecidable (same as materials today); flyers stay downloadable under `/uploads` after ocultamiento, retiro, rejection or deletion (needs an owner policy decision); every edit regenerates fecha ids, so a shared `?date=` link falls back to the next fecha; `GET /events/month` has no row cap; an edit can still overwrite a moderation decision committed between its status re-read and its update (use `FOR UPDATE` or a conditional update).
- Follow-ups from the re-review: a resubmitted evento stores `reviewReason: null`, so Mis envíos and the ficha show no reason while it waits (events/publishing «Mis envíos»: "the reason when it is in revisión previa"); `@Max` on `capacity` has no Spanish message and the form has no upper bound; no concurrency test for the duplicate check on edits, and the device-facultad fix is tested at hook level only; the frontend `EventEdit` type does not include `'RESUBMITTED'`; the parallel-resubmission test may also see 200/200 if the second request reads after the first commits (counts still hold).

### Task 9.2

- Pre-merge review of PR #152 (Devin on Fable 5.2, read-only, `git diff 61d3c7a...83b5d53`, tree hash unchanged): 0 blockers, 8 confirmed should-fix, 12 nits (nits and improvements stay follow-ups). The owner approved fixing the 8.
- Product choices (smallest spec-consistent option, recorded in the specs):
  - A fecha lasts at most 7 days (events/publishing «What an evento holds»); API only, no CHECK. In the form an end time earlier than the start time is the next day, with «Termina el día siguiente»; an untouched stored fecha keeps its instants on edit.
  - Me interesa (mark and unmark) requires an active account; Guardar does not, because moderation/sanctions lets a silenced account save (events/interest «Me interesa»). The refusal reuses the «Me sirvió» explanation.
  - Flyers: at most 50 megapixels (events/publishing «Flyers»); POST and PATCH `/events` use the existing `communityWrite` rate limit.
  - Evento casos show every flyer, gratis or the price note, the cupo and the audiencia (events/publishing «Evento casos in the moderation panel»).
  - Every database session runs `SET TIME ZONE 'UTC'` on connect instead of the `options` startup parameter, and the API checks `SHOW TimeZone` at boot (design.md).
- Commits: `fe88bc9` (fecha cap, Me interesa guard, flyer pixel cap, pre-checks and rate limit), `f2d0f56` (full evento preview for moderators), `bf1ff3e` (UTC on connect), `9ff9968` (overnight fechas, fecha error focus and alert, radio focus rings incl. the reseña forms).
- Test-first through Devin workers on separate databases of an owner-authorized throwaway PostgreSQL 17 cluster (127.0.0.1:55479, builtin C.UTF-8, UTC, synthetic ignored `apps/backend/.env`, fail-closed guard before every database command). RED logs: `fix-b1-{e2e,unit,fe}-red.log`, `fix-b2-{be,fe}-red.log`, `fix-b3-red.log` (a 3-hour shift with `options=` in the URL), `fix-f1-red.log`, `fix-f1b-red{1,2}.log`.
- Full verification after the fixes (`.audit-logs/fixfinal-*.log`, guard 6/6 PASS): backend eslint 0; tsc only the 2 known errors; nest build ok; Jest 335/335; Vitest 469/470, the failure is `plan-reading/safe-fetch.test.ts` timing out under load (code not touched by this change, 3/3 green alone: `fixfinal-safefetch-rerun*.log`); backend e2e batch 1 574/574 and batch 2 303/303; Jest e2e 2/2; migration suite 64/66 (the known PG 17 SQLSTATE pair); frontend eslint the 5 known warnings, tsc 0, Vitest 1045/1045, next build ok; UI e2e 11/12, the scaffold `example.e2e.ts` timed out on the first cold compile and passed on a guarded rerun (`fixfinal-ui-e2e-example-rerun.log`); all 6 eventos UI tests passed. After the commit hook's formatters: backend tsc (2 known), events unit tests and the touched frontend folders (667/667) green again (`postcommit-*.log`). `openspec validate eventos-nucleo --strict`: valid.
- Nits from the scoped re-review, fixed test-first (owner-approved follow-up): N1 the pool awaits `SET TIME ZONE 'UTC'` through pg-pool `onConnect`, so a failed SET closes the connection before any queued statement runs, and logs it (the queued statement only ran when the error and ready-for-query arrived in one read; the test forces that case); N2 the form focuses the first invalid field in page order, so an invalid fecha wins over a later field (react-hook-form focuses in registration order, which also put Modalidad before the title); N3 fecha errors are alerts only after a submit attempt; N4 a malformed fecha time reports only the format error (both comparison rules skip unreadable times). Commits: `6a85da3`, `037f79d`, `9053fb7`.
- Full verification on the final code (`.audit-logs/nitfinal-*.log`, guard 6/6 PASS, fresh throwaway PostgreSQL 17 cluster): backend eslint 0; tsc only the 2 known errors; nest build ok; Jest 335/335; Vitest 470/470; backend e2e batch 1 580/580 and batch 2 304/304 (all 90 files); Jest e2e 2/2; migration suite 64/66 (the known PG 17 SQLSTATE pair); frontend eslint the 5 known warnings, tsc 0, Vitest 1050/1050, next build ok; UI e2e 12/12.
