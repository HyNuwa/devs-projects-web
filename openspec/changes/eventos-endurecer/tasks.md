Units A, B and C have disjoint edit surfaces and may run in parallel. Every task is test-first: the new or extended test fails before the change (RED) and passes after (GREEN). Follow-up numbers refer to PR #152's body.

## 1. Unit A: edits, deletes and flyers (backend)

- [ ] 1.1 Keep fecha ids across edits (follow-up 6, design 1): an e2e test edits the place and adds a fecha, and the unchanged fecha keeps its id and `GET /events/:id?date=<id>` still selects it; a fecha whose time changed gets a new id
- [ ] 1.2 Lock the evento row in edits and deletes (follow-up 8, nit 15l, design 2): e2e tests prove a retiro committed between the edit's first read and its save is not overwritten (409 `EVENT_CHANGED`, status stays `REMOVED`), and a delete racing a resubmission opens no caso on the deleted evento
- [ ] 1.3 Store `reviewReason = 'RESUBMITTED'` on a resubmission (follow-up 9, design 3): e2e test reads it back from the row and `GET /events/:id/edit`
- [ ] 1.4 Read the old flyer paths inside the replacement transaction (nit 15b, design 7): a test with two concurrent replacements leaves no orphan file and no missing file
- [ ] 1.5 Add the missing and flaky tests (follow-ups 11 and 13): two parallel edits racing the duplicate check end with one success and one `DUPLICATE_EVENT`; the parallel-resubmission test asserts exactly one caso and accepts 200/409 or 200/200

## 2. Unit B: DTOs, listing, search and casos (backend)

- [ ] 2.1 Cap `GET /events/month` at 1000 fechas with `truncated` (follow-up 7, design 4): e2e test with 1001 fechas in a month gets 1000 and `truncated: true`, 1000 fechas get `truncated: false`
- [ ] 2.2 Spanish cupo messages (follow-up 10): e2e tests for 0, 1.5 and 2147483648 read the Spanish message giving the range
- [ ] 2.3 Refuse a price note on a gratis evento (nit 15h): e2e test for create and edit
- [ ] 2.4 Ignore a malformed `?date=` on the ficha (nit 15a, design 5): e2e test answers 200 with the next upcoming fecha selected
- [ ] 2.5 Add `faculty.universityName` to the ficha (nit 15f, design 10): e2e test reads it
- [ ] 2.6 One normalisation for evento search (nit 15e, design 6): e2e tests find «C^2 Hack» with `c^2`, find nothing with `^` when no evento holds it, and keep finding «programación» by «programacion»
- [ ] 2.7 Spanish copy for the resubmit refusal on `/me/submissions/EVENT/:id/resubmit` (nit 15g): e2e test reads it
- [ ] 2.8 Name evento casos by title in the Casos queue, user history and Apelaciones (follow-up 3, design 10): e2e tests read the title as `label`
- [ ] 2.9 Use `StrictBoolean()` for `isFree`, `confirmed` and `removeImages` (design 9): e2e tests refuse `removeImages` as `"false"`, `"true"` and `1`, and `isFree` as `"true"` and `1`; the existing `isFree: "false"` and `confirmed` tests stay green
- [ ] 2.10 Week and weekend tests stop reading the real clock (nit 15, design 8): backend e2e cases run at a fixed instant; the UI-e2e support seeds away from the Sunday 24:00 boundary

## 3. Unit C: forms, ficha and calendar (frontend)

- [ ] 3.1 Add `'RESUBMITTED'` to the edit type and show its reason in Mis envíos (follow-ups 12 and 9): component test renders the resubmitted reason
- [ ] 3.2 Cupo upper bound in the form (follow-up 10): component test refuses 2147483648 with the API's message
- [ ] 3.3 «Con costo» requires a price note (nit 15h): component test
- [ ] 3.4 Recompute started fechas at submit (nit 15c, design 12): component test with a fecha that starts while the form is open saves without touching it
- [ ] 3.5 Strip the `field:` prefix from server refusals (nit 15d, design 11): component tests for the new and edit forms
- [ ] 3.6 Universidad in «Abrir en el mapa» (nit 15f): component test reads the link
- [ ] 3.7 Rejected-author copy on the ficha (nit 15i): component test says to correct and resend, and has no appeal text
- [ ] 3.8 Facultad load failure with «Reintentar» (nit 15k): component test fails the request, retries and shows the options
- [ ] 3.9 Calendar note when the month is truncated (follow-up 7): component test
- [ ] 3.10 Component test for the device-facultad fix (follow-up 11)

## 4. Verification and review

- [ ] 4.1 Full verification on a fresh throwaway PostgreSQL 17 cluster: backend lint, tsc (2 known), build, Jest, Vitest, both e2e batches, Jest e2e, migration suite (64/66 known on PG 17); frontend lint (5 known warnings), tsc, Vitest, build; UI e2e
- [ ] 4.2 Read-only review by Devin on Fable 5.2, tree hash unchanged; confirmed should-fix findings fixed test-first, nits listed as follow-ups
