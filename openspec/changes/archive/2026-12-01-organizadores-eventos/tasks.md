# Tasks

## 1. Storage and verification

- [x] 1.1 Start with a PostgreSQL 18 migration test covering an existing community evento, unique membership/follow keys and the audit/points schema. Implement the additive migration and document schema and rollback in `docs/README_DATABASE.md`.
- [x] 1.2 Write API tests for active-account requests, valid official contacts, owner-only request status, and staff-only state transitions. Implement verification and atomic audit writes; verify rejected and revoked requests do not confer publishing capability.
- [x] 1.3 Write API tests for owner membership changes, moderator scope, reason and history filtering, and privacy. Implement publishing membership and moderation actions. Update `docs/README_MODERACION.md` with the settled lifecycle and staff permissions.

## 2. Publishing, discovery and follows

- [x] 2.1 Extend eventos API tests with personal and backed JSON/multipart creates, stale/foreign membership, in-flight revocation, and a backed evento that still needs revisión previa. Implement create-time authorization and backing projection without changing edit access.
- [x] 2.2 Write backend tests for safe backing fields and counts, follow idempotency, revocation, and followed filters on listings/calendar. Implement the read/write APIs and preserve existing visibility, private marks and stable pagination.
- [x] 2.3 Write form and moderation panel component tests, then implement verification request/status, management, staff review and the publish-as selector. Verify inaccessible controls are absent and existing personal drafts and edit flows still work; update `docs/README_FRONTEND.md`.
- [x] 2.4 Write event-card/ficha/filter component tests, then implement the backing badge, follow/sign-in flow and discovery filters. Add a UI e2e journey verifying approval, publishing, follow and revocation against the running apps.

## 3. Reputation

- [x] 3.1 Write ledger and API tests for publication, the Jujuy monthly cap, prior-review approval, concurrent marks across 20, repeated crossings, sanctions, retiro/restore and deletion. Implement event awards and reversals, including rebuild consistency; verify no points on provisional hiding or organizer-only transitions.
- [x] 3.2 Write badge catalog, snapshot and frontend rendering tests for Anfitrión, threshold loss, and hidden/removed/restored eventos. Implement badge display and both point movement labels wherever the ledger is displayed. Update `docs/README_PUNTOS_E_INSIGNIAS.md` and the roadmap.

## 4. Integration and review

- [x] 4.1 Validate OpenSpec; run the backend and frontend lint, typecheck, builds, unit suites, backend e2e/migration suites and UI e2e with guarded disposable PG18. Record RED→GREEN evidence, a real app run, the exact try-it command, and what was not exercised.
- [x] 4.2 Run the read-only independent review required by the workflow, fix confirmed issues test-first, and record the scoped re-review before handing over for merge. [PR #160](https://github.com/HyNuwa/devs-projects-web/pull/160) records the fixes and the passing final Devin Review at `f1725cb`.

## Workflow follow-up

- Open one implementation PR to `main` and wait for owner approval and merge. Archive the change and sync the delta specs in a separate PR after merge.
