## 1. Runtime pins and Postgres 18

- [ ] 1.1 Add `.nvmrc` (`24`) and root `"packageManager": "pnpm@10.32.1"`; verify `pnpm install --frozen-lockfile` succeeds with no lockfile change.
- [ ] 1.2 State PostgreSQL 18 as the target version (dev, CI, production) in `README.md`, `apps/backend/README.md`, `docs/README_DEVOPS.md` and `docs/agents/e2e.md`; verify by readback that no doc still names another version or "any Postgres".
- [ ] 1.3 Run the migration suite (`vitest run --config vitest.migration.config.ts`) against a local Postgres 18 and record 66/66 passing as the baseline in the CI doc.
- [ ] 1.4 Check the `tsx` migration scripts (`test:migration:*`, `test:integration:material-ranking`): port each live one into the Vitest migration suite or list it as manual in the CI doc; verify the doc lists every script in `apps/backend/package.json`.

## 2. Baseline fixes (test-first where a test applies)

- [ ] 2.1 Fix the backend `tsc` error at `src/modules/moderation/review-fixes.test.ts:230`; verify `tsc --noEmit` no longer reports it and the test still passes.
- [ ] 2.2 Fix the backend `tsc` error at `test/history-anonymity.e2e.test.ts:116`; verify backend `tsc --noEmit -p tsconfig.json` exits 0 and the e2e file passes.
- [ ] 2.3 Fix the 5 frontend lint warnings; verify `pnpm --filter frontend exec eslint --max-warnings 0` exits 0 and frontend Vitest still passes.
- [ ] 2.4 Run backend `eslint` without `--fix` and `--max-warnings 0`; fix anything it reports and verify exit 0 with no file changes.
- [ ] 2.5 Make `src/modules/plan-reading/safe-fetch.test.ts` deterministic under load (no wall-clock dependency); verify 20 consecutive runs with `--maxWorkers=4` while another backend suite runs, with no failure.
- [ ] 2.6 Force `TimeZone=UTC` on the connection in `tests/support/seed-e2e.ts`; first add a check that fails with the machine in a non-UTC time zone (RED), then fix (GREEN).
- [ ] 2.7 Delete the scaffold `tests/example.e2e.ts` (or warm `next dev` in `serve-apps.ts` if the owner wants to keep it); verify `pnpm exec e2e run` from a cold `.next` passes.
- [ ] 2.8 Make `apps/backend/.env` optional in `tests/support/e2e-env.ts` (environment wins, file only fills gaps); add a test that `backendEnv()` works with no file and with the file, and that existing local runs are unchanged.
- [ ] 2.9 For any item the owner chooses to allow-list instead, open a tracking issue and record it in the `ci.yml` allow-list comment; verify no job uses `continue-on-error` without such a comment.

## 3. Workflow

- [ ] 3.1 Add the composite setup action (checkout, pnpm, Node from `.nvmrc`, pnpm cache, frozen install, `prisma generate`); verify it on a throwaway job in the PR run.
- [ ] 3.2 Add `.github/workflows/ci.yml` with triggers (`pull_request` and `push` to `main`, `workflow_dispatch`), `concurrency` with cancel-in-progress, and `permissions: contents: read`; verify with `actionlint` locally.
- [ ] 3.3 Add `lint-typecheck` and `unit` jobs; verify both green on the PR run.
- [ ] 3.4 Add `migrations` with a `postgres:18.1` service and `TZ=UTC`; verify 66/66 on the PR run and that the job log shows server version 18.
- [ ] 3.5 Add `backend-e2e` (Vitest e2e then Jest e2e) with the Postgres 18 service and the non-secret test environment of design D3 (plus Redis if the app requires it at boot); verify green and record its duration.
- [ ] 3.6 Add `build` (backend `nest build`, frontend `next build`) with the Next build cache; verify green and that a second run restores the cache.
- [ ] 3.7 Add `ui-e2e` with the Postgres 18 service, browser cache and `.e2e/` uploaded as an artifact on failure, on the trigger the owner chose (default: every PR, not required); verify green and that a forced failure uploads the artifact.
- [ ] 3.8 If `backend-e2e` takes over 15 minutes, split it with `matrix.shard` and one Postgres service per shard; verify every shard green and the total test count equal to the unsharded run.
- [ ] 3.9 Prove the checks bite: push a temporary commit with a lint error, a failing unit test and a failing migration test; verify each corresponding job goes red, then drop the commit.

## 4. Documentation and handoff

- [ ] 4.1 Write the CI doc (jobs, local command for each, measured durations, how to read a failure, allow-list if any, the local-only offline Prisma/fonts workaround); verify every command in it runs locally.
- [ ] 4.2 Update `docs/README_DEVOPS.md` ("Orden sugerido" item 1 done, the `ci.yml` row matches the real jobs) and comment on issue #130 with the PR link only after the owner approves.
- [ ] 4.3 Hand the owner the list of job names to mark as required checks on `main` (open question 2); the owner applies branch protection.
