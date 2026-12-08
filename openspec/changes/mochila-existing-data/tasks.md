## 1. Existing-data dashboard

- [x] 1.1 Add tests for authenticated, owner-scoped and visibility-filtered saved materials, and implement the paginated read. PostgreSQL 18.1: 6/6 pass; focused unit: 1/1 pass. Initial backend RED was blocked by missing generated Prisma client, generated before successful verification.
- [x] 1.2 Add dashboard and navigation tests, implement Mochila with real data, independent failures, empty states and responsive illustrations. Frontend RED observed; new tests pass in full suite.
- [x] 1.3 Register illustration provenance and strictly validate this change. `openspec validate mochila-existing-data --strict`: pass.
- [ ] 1.4 Run lint, typecheck, unit tests and build; capture before/after and kero-audit desktop/mobile including empty, error and signed-out states.
- [ ] 1.5 Open PR1 against main with Spanish body and orphan-branch captures; wait for green CI and mergeability without merging.

## Decisions for later changes

Coordinator confirmed on 2026-12-08: retain only 20 most recently opened distinct materials per user, show latest 3, delete older rows, delete associated rows when a material is removed or the account is deleted.

## Verification in progress

Both typechecks, both production builds and frontend lint passed. Frontend full suite: 1357/1358 tests pass, with an unrelated 10-second timeout in ExamForm's preview test during concurrent build/lint; focused rerun pending. Backend lint identified formatting and unsafe test response mapping, corrected before commit. Live capture startup via Start-Process was refused before execution; coordinator authorized alternative background mechanisms and requested immediate commit/push for safety. No live captures or kero-audit proof yet. Isolated PostgreSQL 18.1 cluster is stopped and retained outside the repository; its path is recorded in ignored `.audit-logs/mochila-pg-root.txt`.

Risk: item 2 (new authenticated private read), item 3 (shared account and Mi espacio navigation). Rollback is this change's additive endpoint, dashboard, assets and navigation entries; no migration or data transformation is involved.
