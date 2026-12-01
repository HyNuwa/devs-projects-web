Units A, B and C have disjoint edit surfaces and may run in parallel. Every task is test-first: the new or extended test fails before the change (RED) and passes after (GREEN). Follow-up numbers refer to PR #152's body.

## 1. Unit A: edits, deletes and flyers (backend)

- [x] 1.1 Keep fecha ids across edits (follow-up 6, design 1): an e2e test edits the place and adds a fecha, and the unchanged fecha keeps its id and `GET /events/:id?date=<id>` still selects it; a fecha whose time changed gets a new id
- [x] 1.2 Lock the evento row in edits and deletes (follow-up 8, nit 15l, design 2): e2e tests prove a retiro committed between the edit's first read and its save is not overwritten (409 `EVENT_CHANGED`, status stays `REMOVED`), and a delete racing a resubmission opens no caso on the deleted evento
- [x] 1.3 Store `reviewReason = 'RESUBMITTED'` on a resubmission (follow-up 9, design 3): e2e test reads it back from the row and `GET /events/:id/edit`
- [x] 1.4 Read the old flyer paths inside the replacement transaction (nit 15b, design 7): a test with two concurrent replacements leaves no orphan file and no missing file
- [x] 1.5 Add the missing and flaky tests (follow-ups 11 and 13): two parallel edits racing the duplicate check end with one success and one `DUPLICATE_EVENT`; the parallel-resubmission test asserts exactly one caso and accepts 200/409 or 200/200

## 2. Unit B: DTOs, listing, search and casos (backend)

- [x] 2.1 Cap `GET /events/month` at 1000 fechas with `truncated` (follow-up 7, design 4): e2e test with 1001 fechas in a month gets 1000 and `truncated: true`, 1000 fechas get `truncated: false`
- [x] 2.2 Spanish cupo messages (follow-up 10): e2e tests for 0, 1.5 and 2147483648 read the Spanish message giving the range
- [x] 2.3 Refuse a price note on a gratis evento (nit 15h): e2e test for create and edit
- [x] 2.4 Ignore a malformed `?date=` on the ficha (nit 15a, design 5): e2e test answers 200 with the next upcoming fecha selected
- [x] 2.5 Add `faculty.universityName` to the ficha (nit 15f, design 10): e2e test reads it
- [x] 2.6 One normalisation for evento search (nit 15e, design 6): e2e tests find «C^2 Hack» with `c^2`, find nothing with `^` when no evento holds it, and keep finding «programación» by «programacion»
- [x] 2.7 Spanish copy for the resubmit refusal on `/me/submissions/EVENT/:id/resubmit` (nit 15g): e2e test reads it
- [x] 2.8 Name evento casos by title in the Casos queue, user history and Apelaciones (follow-up 3, design 10): e2e tests read the title as `label`
- [x] 2.9 Use `StrictBoolean()` for `isFree`, `confirmed` and `removeImages` (design 9): e2e tests refuse `removeImages` as `"false"`, `"true"` and `1`, and `isFree` as `"true"` and `1`; the existing `isFree: "false"` and `confirmed` tests stay green
- [x] 2.10 Week and weekend tests stop reading the real clock (nit 15, design 8): backend e2e cases run at a fixed instant; the UI-e2e support seeds away from the Sunday 24:00 boundary

## 3. Unit C: forms, ficha and calendar (frontend)

- [x] 3.1 Add `'RESUBMITTED'` to the edit type and show its reason in Mis envíos (follow-ups 12 and 9): component test renders the resubmitted reason
- [x] 3.2 Cupo upper bound in the form (follow-up 10): component test refuses 2147483648 with the API's message
- [x] 3.3 «Con costo» requires a price note (nit 15h): component test
- [x] 3.4 Recompute started fechas at submit (nit 15c, design 12): component test with a fecha that starts while the form is open saves without touching it
- [x] 3.5 Strip the `field:` prefix from server refusals (nit 15d, design 11): component tests for the new and edit forms
- [x] 3.6 Universidad in «Abrir en el mapa» (nit 15f): component test reads the link
- [x] 3.7 Rejected-author copy on the ficha (nit 15i): component test says to correct and resend, and has no appeal text
- [x] 3.8 Facultad load failure with «Reintentar» (nit 15k): component test fails the request, retries and shows the options
- [x] 3.9 Calendar note when the month is truncated (follow-up 7): component test
- [x] 3.10 Component test for the device-facultad fix (follow-up 11)

## 4. Verification and review

- [x] 4.1 Full verification on a fresh throwaway PostgreSQL 17 cluster: backend lint, tsc (2 known), build, Jest, Vitest, both e2e batches, Jest e2e, migration suite (64/66 known on PG 17); frontend lint (5 known warnings), tsc, Vitest, build; UI e2e
- [x] 4.2 Read-only review by Devin on Fable 5.2, tree hash unchanged; confirmed should-fix findings fixed test-first, nits listed as follow-ups

## Notes

- Apply ran as three parallel Devin units (A: 1.x, B: 2.x, C: 3.x) on disjoint edit surfaces, each with its own database on a throwaway PostgreSQL 17 cluster. RED was observed before each rule except 1.5's duplicate race and 2.9, which pin existing behavior (1.5 was mutation-checked by removing the author lock), and 2.10, whose flake depends on the real clock.
- Orchestrator fixes after the units: `events-moderation.e2e.test.ts` now expects the evento title as caso label (2.8); `confirmed` keeps its raw-value transform without `@IsBoolean()`, because `StrictBoolean()` added an English «must be a boolean value» next to the Spanish message (RED test in `events-hardening-dto.e2e.test.ts`).
- The resubmitted reason reuses the app's existing copy «Lo reenviaste: moderación lo revisa de nuevo antes de publicarlo.»; the publishing delta spec says so.
- The UI-e2e weekend seed waits (at most 60 s) when the Jujuy week is about to end, then seeds the next weekend.

## Verification (final, on 4f067d0)

Fresh throwaway PostgreSQL 17.0 cluster on 127.0.0.1:55479 (builtin C.UTF-8, UTC), synthetic ignored `apps/backend/.env`, fail-closed guard before every database step, offline install, no downloads.

| Step | Result |
|---|---|
| backend eslint | 0 problems |
| backend tsc | 2 errors, the known pre-existing pair |
| nest build | ok |
| Jest | 335/335 |
| backend Vitest | 481/481 |
| backend e2e batch 1 / 2 | 614/614, 320/320 |
| Jest e2e | 2/2 |
| migration suite | 64/66, the known PostgreSQL 17 pair (23001 vs 23503) |
| frontend eslint | 5 known warnings |
| frontend tsc | 0 |
| frontend Vitest | 1068/1068 |
| next build | ok (run with `NODE_ENV` unset) |
| UI e2e | 12/12 on a fresh `_e2e` database (the eventos UI tests refuse a database where their accounts already exist) |

## Review

- Fable 5.2, read-only (`--permission-mode auto`), tree hash identical before and after. 0 blockers, 2 should-fix, 5 nits.
- Should-fix 1: an edit going to revisión previa and a report could deadlock (row lock and report advisory lock taken in opposite orders). Fixed in `4f067d0`: the edit takes the advisory lock before the row. RED: 500 and a PostgreSQL deadlock; GREEN: 202 and 409 `EVENT_UNDER_REPORT`.
- Should-fix 2: description search did not fold like the title and the query. Fixed in `4f067d0` (NFD and every combining mark); RED: «Jūdō» in a description not found by «judo».
- Nit 3 (the earlier-month test can be cut by the cap on a reused database) fixed in `4f067d0`.
- Scoped re-review: findings 1–3 FIXED, no new blocker or should-fix, tree hash identical.
- Follow-ups (not acted on):
  - The UI-e2e weekend seed blocks with `Atomics.wait`, up to 61 s.
  - Historial still names evento retiros and auto-hides «Evento».
  - A stripped `images.N:` prefix no longer says which flyer failed.
  - The combining-mark ranges are built at every module load (about 0.1 s).
  - The SQL `\s` and `lower()` depend on the database locale, unlike `normalizeEventTitle`.
