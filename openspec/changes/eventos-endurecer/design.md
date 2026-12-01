## Context

See proposal.md for the list. Events code lives in `apps/backend/src/modules/events`; an edit runs `EventsService.update`, which takes the author's advisory lock (`events:<authorId>`) and re-reads the status, then replaces every field and every fecha (`dates: { deleteMany: {}, create }`). Moderation decisions change the evento row with a conditional update on its status (`updateTargetStatusFrom`) and take no author lock. `remove()` takes no lock at all.

## Goals / Non-Goals

**Goals:** close the listed follow-ups test-first without a migration or a new dependency.

**Non-Goals:** flyer retention (follow-up 5), casos on deleted content (4), CI and the pre-existing `tsc`/lint warnings (1, 2, 14, 16), a stored search key for descriptions, an injectable app clock.

## Decisions

1. **Fecha diff instead of replace.** `update` loads the current fechas, keeps every one whose `(startsAt, endsAt)` equals an incoming one (each match used once), deletes the rest and creates the new ones. Alternative: let the client send fecha ids. Rejected: it widens the API and the form for a case (only the time changed) that is honestly a different fecha.
2. **Row lock for edits and deletes.** Inside the edit transaction, after the author lock, `SELECT … FROM events WHERE id = $1 FOR UPDATE`, then re-read `status` and `deletedAt`. A changed status or a deletion answers `409 EVENT_CHANGED` (deleted → `404`, as for any deleted evento). `remove()` runs in a transaction with the same row lock. Moderation's conditional update already takes the row lock, so decisions and edits serialise on the row. Alternative: make moderation take the author lock. Rejected: it touches every target type.
3. **`reviewReason = 'RESUBMITTED'`** on a resubmission, as materials already do (`materials.service.ts`); readers already map `RESUBMITTED` for the notice.
4. **Month cap.** `month()` selects `MONTH_LIMIT + 1` rows (1000 + 1), returns the first 1000 and `truncated: rows > 1000`. The frontend type adds `truncated: boolean`.
5. **Ficha `date`.** `EventFichaQueryDto.date` drops `@IsUUID`; the service treats a value that is not a UUID like an unknown fecha (no database lookup with it).
6. **Search.** Today the query key comes from the shared `normalizeSearchKey` (strips `\p{Diacritic}`, which includes `^` and `` ` ``), the title from `normalized_title` (`normalizeEventTitle`, strips `\p{M}` only) and the description from `searchKeySql`. Evento search (the Eventos group of `/buscar` and its suggestions) now derives its key from the raw query with `normalizeEventTitle`, the same function as the stored title, so `c^2` finds «C^2 Hack» and `^` only finds titles or descriptions that contain it. The shared `common/search/search-key.ts` stays as is (subjects and materials use it). A key that is empty after normalising short-circuits to no eventos.
7. **Flyer replacement.** `EventImageService.replace` reads the old paths inside the transaction, after `persist` took its locks, so the files removed after commit are the ones that row really had.
8. **Week/weekend tests.** Backend e2e fixes the process clock (`vi.useFakeTimers({ toFake: ['Date'] })` at a fixed Wednesday) for those cases; the UI support seeds relative to a reference date that is not near Sunday 24:00 Jujuy. Production code keeps `new Date()`.
9. **Strict booleans.** Replace the hand-written raw-value `@Transform` + `@IsBoolean()` on `isFree`, `confirmed` (keeps `@Equals(true)`) and `removeImages` with `StrictBoolean()`; e2e tests pin `"false"`, `"true"` and `1` as refused for `removeImages` (and `isFree` `"true"`, `1`).

10. **API contracts shared by backend and frontend units.** `GET /events/month` → `{ month, days, truncated }`. Ficha → `faculty: { id, name, shortName, universityName }`. A caso about an evento has `target.label` = the evento's title (queue rows, user history and Apelaciones read `label`). `GET /events/:id/edit` may answer `reviewReason: 'RESUBMITTED'`.
11. **Form refusals.** The eventos forms strip a leading `^[\w.]+: ` from each server message before showing it; field-mapped refusals keep their mapping.
12. **Started fechas in the edit form** are recomputed against the clock at submit, not at load.

## Risks / Trade-offs

- [Row lock adds a wait to a moderation decision on an evento being edited] → transactions are short; same pattern as the existing advisory locks.
- [`priceNote` with `isFree: true` is now refused] → the form never sends both; an API client gets a Spanish 400.
- [Month cap hides fechas past 1000] → far above UNJu volume; the calendar says so and filters narrow it.
