## 1. Storage and publishing

- [x] 1.1 RED→GREEN on PostgreSQL 18: add an additive migration and migration coverage for notices, photos, saves, and moderation references.
- [x] 1.2 RED→GREEN API tests: implement authenticated create/edit, validation for all four intents, normalization, duplicate and rate checks, suspicious-link review, and concurrency handling.
- [x] 1.3 RED→GREEN API tests: implement author pause, renew, sold, soft delete and 30-day availability; ensure these actions cannot undo moderation.
- [x] 1.4 RED→GREEN API tests: implement validated photos and guarded photo delivery, including retired/expired notices and authorized moderation access.

## 2. Moderation and discovery

- [x] 2.1 RED→GREEN API tests: wire avisos to reports, decisions, case previews, resubmission, appeals and faculty scope, plus the author's status and availability in Mis envíos.
- [x] 2.2 RED→GREEN API tests: add listing, filters, detail, private saves, shared search and signed-in contact with independently checked visibility. Verify no contact in public responses.

## 3. Interface and docs

- [x] 3.1 RED→GREEN component tests: implement the responsive hub, filters, aviso/tutor detail, contact and saves; integrate search and desktop/mobile navigation.
- [x] 3.2 RED→GREEN component tests: build create/edit with four intents, photos, errors, and the Mis envíos controls and in-app tutor notice; update Normas and affected domain docs.

## 4. Verification and review

- [x] 4.1 RED→GREEN real Chromium: add `tests/clasificados.e2e.ts` for publishing, public discovery, session-gated contact and moderation/availability, and capture desktop/mobile evidence against the final change.
- [x] 4.2 Validate OpenSpec strictly, run the full CI-equivalent matrix on guarded disposable PostgreSQL 18, and record command results, RED→GREEN summaries and untested cases.
- [x] 4.3 Run an independent strict review, reproduce and fix confirmed issues test-first, and record the outcome. Archive/sync only after the implementation PR merges.
