## Why

`main` has no CI. Every PR is verified by hand: backend lint, `tsc`, build, Jest, Vitest, two Vitest e2e batches, Jest e2e and the migration suite, frontend lint, `tsc`, Vitest and build, and the UI suite through the `e2e` runner. That is about 2,500 tests. A regression only shows up when someone remembers to run the right command. `docs/README_DEVOPS.md` ("Orden sugerido") puts `ci.yml` first, and old issue #130 (T-006) asks for it. The repo is public, so standard GitHub-hosted runners are free.

## What Changes

- Add `.github/workflows/ci.yml`. It runs on every pull request to `main` and on pushes to `main`, with these jobs: lint and typecheck for both apps; unit tests (backend Jest and Vitest, frontend Vitest); backend e2e (Vitest e2e and Jest e2e) against a pinned `postgres:18.x` service, sharded if a single job runs too long; the migration suite against the same service; and the frontend production build.
- Add a UI e2e job (`e2e run`, the deterministic `tests/*.e2e.ts`) that runs on the trigger the owner chooses (see Open questions).
- Pin PostgreSQL 18 as the project's target version (dev, CI and production) in `docs/README_DEVOPS.md`, `README.md` and `apps/backend/README.md`. The two migration tests that expect SQLSTATE 23001 pass on 18 and fail on 17, so 17 is no longer supported.
- Clear the known baseline before the jobs become strict; no allow-list:
  - 2 backend `tsc` errors (`src/modules/moderation/review-fixes.test.ts:230`, `test/history-anonymity.e2e.test.ts:116`);
  - 5 frontend lint warnings;
  - `src/modules/plan-reading/safe-fetch.test.ts` timing out under load;
  - `tests/support/seed-e2e.ts` not forcing `TimeZone=UTC` on its connection;
  - the scaffold `tests/example.e2e.ts` timing out on a cold `next dev` compile;
  - the local-only setup the e2e runs needed (offline Prisma schema engine, mocked Google Fonts via `NEXT_FONT_GOOGLE_MOCKED_RESPONSES`), which the runner replaces with plain network access.
- Make the backend e2e setup and `tests/support/serve-apps.ts` work without a local `apps/backend/.env` file, from environment variables the workflow sets with non-secret test values.
- Add a short `docs/README_CI.md` (or a section in `README_DEVOPS.md`) listing the jobs, how to reproduce each locally, and how to read a failure.

Not in this change: deployment, Docker images, Dependabot, coverage gates, and branch protection settings on GitHub (the owner sets those).

**Optional later step, out of scope:** Devin's GitHub app ("Devin.ai Integration") can pick up a failed check and push a fix through the Devin API. It needs a Devin cloud account and an API key stored as a repository secret, and every run consumes ACUs. Revisit once CI has been green and stable for a while.

## Capabilities

### New Capabilities

None. OpenSpec specs in this repo describe product behavior by domain (`academic-*`, `events`, `moderation`, `reputation`, `security`, `frontend`); there is no tooling or devops spec, and CI does not change what any user, API client or downstream system observes. The change sets `skip_specs: true` in `.openspec.yaml`; the contract for CI lives in `design.md` and the documentation it adds.

### Modified Capabilities

None.

## Impact

- New: `.github/workflows/ci.yml`, CI docs.
- Edited tests and test support: `review-fixes.test.ts`, `history-anonymity.e2e.test.ts`, `safe-fetch.test.ts`, `tests/support/seed-e2e.ts`, `tests/support/e2e-env.ts`, `tests/support/serve-apps.ts`, `tests/example.e2e.ts` (fixed or deleted), and whatever frontend files hold the 5 lint warnings.
- Docs: Postgres 18 pinned in `README.md`, `apps/backend/README.md`, `docs/README_DEVOPS.md`, `docs/agents/e2e.md`.
- Developers on PostgreSQL 17 must move to 18 to get a green migration suite locally.
- No application code, API, data or migration changes. No new runtime dependencies.
- Secrets: none required for the proposed jobs (all credentials are throwaway test values for the service container). The UI e2e job needs none either while the suite has no `agent.*` steps.

## Owner decisions

1. **UI e2e trigger.** Run the deterministic suite on every PR to `main`.
2. **Required checks and branch protection.** The owner protects `main` and requires all six jobs: `lint-typecheck`, `unit`, `backend-e2e`, `migrations`, `build` and `ui-e2e`.
3. **Backend e2e sharding.** Start unsharded and measure on GitHub Actions before considering a split.
4. **Allow-list vs fix.** Fix every baseline item; no exceptions.
5. **Branch base.** Keep `main` as the PR base and push trigger.
