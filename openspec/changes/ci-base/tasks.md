## 1. Runtime pins and Postgres 18

- [x] 1.1 Add `.nvmrc` (`24`) and root `"packageManager": "pnpm@10.32.1"`; verify `pnpm install --frozen-lockfile` succeeds with no lockfile change.
- [x] 1.2 State PostgreSQL 18 as the target version (dev, CI, production) in `README.md`, `apps/backend/README.md`, `docs/README_DEVOPS.md` and `docs/agents/e2e.md`; verify by readback that no doc still names another version or "any Postgres".
- [x] 1.3 Run the migration suite (`vitest run --config vitest.migration.config.ts`) against a local Postgres 18 and record 66/66 passing as the baseline in the CI doc.
- [x] 1.4 Check the `tsx` migration scripts (`test:migration:*`, `test:integration:material-ranking`): port each live one into the Vitest migration suite or list it as manual in the CI doc; verify the doc lists every script in `apps/backend/package.json`.

## 2. Baseline fixes (test-first where a test applies)

- [x] 2.1 Fix the backend `tsc` error at `src/modules/moderation/review-fixes.test.ts:230`; verify `tsc --noEmit` no longer reports it and the test still passes.
- [x] 2.2 Fix the backend `tsc` error at `test/history-anonymity.e2e.test.ts:116`; verify backend `tsc --noEmit -p tsconfig.json` exits 0 and the e2e file passes.
- [x] 2.3 Fix the 5 frontend lint warnings; verify `pnpm --filter frontend exec eslint --max-warnings 0` exits 0 and frontend Vitest still passes.
- [x] 2.4 Run backend `eslint` without `--fix` and `--max-warnings 0`; fix anything it reports and verify exit 0 with no file changes.
- [x] 2.5 Make `src/modules/plan-reading/safe-fetch.test.ts` deterministic under load (no wall-clock dependency); verify 20 consecutive runs with `--maxWorkers=4` while another backend suite runs, with no failure.
- [x] 2.6 Force `TimeZone=UTC` on the connection in `tests/support/seed-e2e.ts`; first add a check that fails with the machine in a non-UTC time zone (RED), then fix (GREEN).
- [x] 2.7 Delete the scaffold `tests/example.e2e.ts`; verify `pnpm exec e2e run --retries 0` from a cold `.next` passes.
- [x] 2.8 Make `apps/backend/.env` optional in `tests/support/e2e-env.ts` (environment wins, file only fills gaps); add a test that `backendEnv()` works with no file and with the file, and that existing local runs are unchanged.
- [x] 2.9 Verify no baseline item is allow-listed and no job uses `continue-on-error`.

## 3. Workflow

- [x] 3.1 Check out the repo in each job before using the local composite action (pnpm, Node from `.nvmrc`, pnpm cache, frozen install, `prisma generate`); verify it in the PR run.
- [x] 3.2 Add `.github/workflows/ci.yml` with triggers (`pull_request` and `push` to `main`, `workflow_dispatch`), `concurrency` with cancel-in-progress, and `permissions: contents: read`; verify with `actionlint` locally.
- [x] 3.3 Add `lint-typecheck` and `unit` jobs; verify both green on the PR run.
- [x] 3.4 Add `migrations` with a `postgres:18.1` service and `TZ=UTC`; verify 66/66 on the PR run and that the job log shows server version 18.
- [x] 3.5 Add `backend-e2e` (Vitest e2e then Jest e2e) with the Postgres 18 service and the non-secret test environment of design D3 (plus Redis if the app requires it at boot); verify green and record its duration.
- [x] 3.6 Add `build` (backend `nest build`, frontend `next build`) with the Next build cache; verify green and that a second run restores the cache.
- [ ] 3.7 Add required `ui-e2e` on every PR to `main`, with the Postgres 18 service, browser cache and `.e2e/` uploaded as an artifact on failure; verify green and that a forced failure uploads the artifact.
- [x] 3.8 Measure the unsharded `backend-e2e` job on Actions. If it takes over 15 minutes, consider sharding as a follow-up.
- [ ] 3.9 Prove the checks bite on a disposable branch: verify a lint error, a failing unit test and a failing migration test each turn the corresponding job red. Do not rewrite the implementation branch.

The [first green Actions run](https://github.com/HyNuwa/devs-projects-web/actions/runs/46659619100) confirmed all six jobs and restored the Next and Chromium caches. The forced UI artifact upload and the disposable-branch failure exercise are still pending.

## 4. Documentation and handoff

- [x] 4.1 Write the CI doc (jobs, local command for each, measured local durations, failure diagnosis and offline Prisma/fonts workarounds); verify the job commands locally.
- [ ] 4.2 Update `docs/README_DEVOPS.md` ("Orden sugerido" item 1 done, the `ci.yml` row matches the real jobs) and comment on issue #130 with the PR link only after the owner approves.
- [x] 4.3 Document the six required checks and hand off `main` protection to the owner in `docs/README_CI.md`.
