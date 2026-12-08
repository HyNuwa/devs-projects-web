## 1. Existing-data dashboard

- [x] 1.1 Add tests for authenticated, owner-scoped and visibility-filtered saved materials, and implement the paginated read. PostgreSQL 18.1: 6/6 pass; focused unit: 1/1 pass. Initial backend RED was blocked by missing generated Prisma client, generated before successful verification.
- [x] 1.2 Add dashboard and navigation tests, implement Mochila with real data, independent failures, empty states and responsive illustrations. Frontend RED observed; new tests pass in full suite.
- [x] 1.3 Register illustration provenance and strictly validate this change. `openspec validate mochila-existing-data --strict`: pass.
- [x] 1.4 Run lint, typecheck, unit tests and build; capture before/after and kero-audit desktop/mobile including empty, error and signed-out states. Both builds/typechecks pass; backend Jest 336/336 and Vitest 512/512 pass; PostgreSQL 18.1 focused integration 6/6 pass; frontend focused navigation/dashboard 21/21 and ExamForm-inclusive rerun 50/50 pass. Full frontend run passed 1357/1358 with one ExamForm timeout, then that file passed on focused rerun. Ten correct-origin captures and kero measurements have no hard failures (populated, empty, saved-read error, account menu and signed-out at 1440x900/390x844).
- [ ] 1.5 Open PR1 against main with Spanish body and orphan-branch captures; wait for green CI and mergeability without merging.

## Decisions for later changes

Coordinator confirmed on 2026-12-08: retain only 20 most recently opened distinct materials per user, show latest 3, delete older rows, delete associated rows when a material is removed or the account is deleted.

## Verification in progress

Initial implementation was committed and pushed as `163921d` at the coordinator's request. Backend test lint issues were corrected and its targeted lint passed; frontend lint passed. Live servers work via the shell's running session (backend) and `cmd /c start /b` (frontend), not Start-Process. Preview uses unused ports 3210/3211 and a disposable PostgreSQL 18.1 cluster on 55438, with generated local-only fixtures, no real credentials. Browser measurements assert the exact target origin; early wrong-origin captures after a preview restart were discarded and replaced. Only the valid captures will be published to the orphan asset branch. All source artwork remains unchanged; the mobile hero stays visible. Compact horizontally scrollable Mochila tabs preserve the default layout on other Mi espacio pages and correct the measured nested-radius advisory. A simulated network failure affected only the saved-material read; its retry was observed to restore the list without losing other sections. The design-token verifier reports eight unchanged baseline findings in unrelated screens; asset verification passes. Full logs stay in ignored `.audit-logs/`; captures and measurements stay outside the working tree. Focus/hover contrast, reduced-motion reload and load-time console collection are explicitly not measured by the standalone kero script.

Risk: item 2 (new authenticated private read), item 3 (shared account and Mi espacio navigation). Rollback is this change's additive endpoint, dashboard, assets and navigation entries; no migration or data transformation is involved.
