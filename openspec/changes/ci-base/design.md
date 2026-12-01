## Context

See proposal.md (Why). Facts that shape the workflow:

- pnpm workspace (`apps/backend`, `apps/frontend`), lockfile v9, pnpm 10, Node 24 locally. No `packageManager` or `engines` field yet.
- Backend: NestJS + Prisma 7 (`prisma-client-js` generator, output `src/generated/prisma`, driver adapter `@prisma/adapter-pg`). Jest for `*.spec.ts` and `*.e2e-spec.ts`; Vitest for `*.test.ts`, with three configs: unit (`vitest.config.ts`), e2e (`vitest.e2e.config.ts`, `fileParallelism: false`, about 95 files, one database) and migration (`vitest.migration.config.ts`, `prisma/migration-tests/**/*.test.ts`, each test inside a rolled-back transaction).
- The backend e2e global setup creates `<DATABASE_URL db>_e2e` (or `E2E_DATABASE_URL`) and runs `prisma migrate deploy`; it needs only a reachable Postgres and `DATABASE_URL`.
- UI e2e: `e2e.config.ts` starts `tests/support/serve-apps.ts`, which seeds an admin, builds the backend, runs it on :3101 and `next dev` on :3100. `tests/support/e2e-env.ts` reads `apps/backend/.env` from disk; CI has no such file. The suite uses deterministic `screen`/`expect` steps; the configured agent model (ChatGPT OAuth) is only needed by `agent.*` steps, which no test uses today.
- Locally the runs needed an offline Prisma schema engine and `NEXT_FONT_GOOGLE_MOCKED_RESPONSES` because the dev machine had no network for those downloads. GitHub-hosted Ubuntu runners have network access.
- Owner decision: PostgreSQL 18 everywhere. Two migration tests (`institutions`, `moderator-scopes`) expect SQLSTATE 23001, which only 18 returns.

## Goals / Non-Goals

**Goals:**
- One workflow, `ci.yml`, on `pull_request` to `main` and `push` to `main`, plus `workflow_dispatch`.
- Every check developers run by hand today runs in CI, with zero errors and zero warnings, or an explicit, commented allow-list.
- No repository secrets.
- Wall time for a PR under about 15 minutes for the required jobs.

**Non-Goals:**
- Deploy, Docker, release, Dependabot, coverage thresholds.
- Changing GitHub settings (branch protection, required checks): the owner does that after the workflow lands.
- Devin auto-fix of failed checks (optional later step, see proposal).

## Decisions

### D1. Job layout

All jobs run on `ubuntu-24.04` and start in parallel. Each checks out the repository before invoking the local composite action (`.github/actions/setup`): `pnpm/action-setup` with the version pinned in root `packageManager`, `actions/setup-node` with `node-version-file: .nvmrc` and `cache: pnpm`, `pnpm install --frozen-lockfile`, then `pnpm --filter backend exec prisma generate`.

| Job | Commands | Service | Est. time |
|---|---|---|---|
| `lint-typecheck` | backend `eslint` (no `--fix`, `--max-warnings 0`), backend `tsc --noEmit -p tsconfig.json`; frontend `eslint --max-warnings 0`, frontend `tsc --noEmit` | none | 3–4 min |
| `unit` | backend `jest --maxWorkers=2`, backend `vitest run`; frontend `vitest run` | none | 4–6 min |
| `backend-e2e` | backend `vitest run --config vitest.e2e.config.ts`, then `jest --config ./test/jest-e2e.json` | `postgres:18.x` | 8–12 min (measure; see D4) |
| `migrations` | backend `vitest run --config vitest.migration.config.ts` (66 tests) | `postgres:18.x` | 2–3 min |
| `build` | backend `nest build`; frontend `next build` | none | 4–6 min |
| `ui-e2e` | `pnpm exec e2e run` | `postgres:18.x` | 8–12 min |

Estimated PR wall time: about 12 minutes (the longest job plus 1–2 minutes of setup), about 35 runner-minutes in total. Estimates come from local run times and need confirming on the first green run.

Why separate jobs: a failure names its area, jobs run in parallel, and each database job gets its own service. Alternative considered: one job running `test:all` (simpler, but 25+ minutes serial and one opaque red X).

Lint runs ESLint directly rather than the `lint` script, because the backend script passes `--fix`, which would hide errors in CI.

The `tsx` migration scripts (`test:migration:*`, `test:integration:material-ranking`) are not in the Vitest migration config. During apply, check whether they still run; port live ones into the Vitest suite or list them in the CI doc as manual, never silently skip them.

### D2. Postgres service

`services.postgres.image: postgres:18.1` (exact minor, bumped deliberately), `POSTGRES_PASSWORD: postgres` (throwaway, not a secret), health check `pg_isready`, port 5432. Jobs set `TZ=UTC` and use `127.0.0.1`. The Vitest backend e2e setup creates and migrates `devs_project_e2e`; Jest reuses it. The UI job provisions its own `devs_project_e2e` service database and applies the migrations directly before seeding it. The migration tests use a separate, empty `devs_project` database.

### D3. Environment without `.env`

The workflow supplies a database URL and a fixed synthetic JWT value. Test mode avoids SMTP and uses in-memory rate limits with no Redis URL. Uploads use the app's local test workspace without Drive credentials, and the UI runner sets the CORS origin to its own frontend address. `apps/backend/.env` is optional for UI e2e; the file only fills gaps in the process environment.

### D4. Sharding

Vitest supports `--shard=i/n`. With `fileParallelism: false` and one database, sharding means a matrix of N jobs, each with its own Postgres service, so shards never share data. Start with one job, record its time, and introduce `matrix.shard: [1, 2]` only if it exceeds 15 minutes (open question 3 in the proposal).

### D5. Caching

- pnpm store through `actions/setup-node` `cache: pnpm` (keyed on `pnpm-lock.yaml`).
- Next build cache: `actions/cache` on `apps/frontend/.next/cache`, keyed on the lockfile and a hash of `apps/frontend/src/**`.
- Prisma: `prisma generate` runs every job (seconds); its engines download from `binaries.prisma.sh` into `node_modules` during install, which the pnpm cache does not keep, so no extra cache is needed unless downloads prove slow or flaky.
- `e2e` browser binaries: cache the Playwright browser directory by OS, architecture and lockfile (which pins `@e2e-dev/web` and its browser dependency); run `e2e-web install chromium --with-deps` on a cache miss.

### D6. Prisma engine and fonts on runners

On Ubuntu runners with network access, `pnpm install` runs Prisma's postinstall (allowed by `onlyBuiltDependencies`), which downloads the `debian-openssl-3.0.x` schema engine; no `binaryTargets` change and no offline engine path are needed. `next/font/google` downloads Figtree and Caveat at build time from Google Fonts, which works on runners, so CI does not set `NEXT_FONT_GOOGLE_MOCKED_RESPONSES`. `e2e.config.ts` keeps forwarding it for offline local runs; `docs/agents/e2e.md` explains that it is a local-only workaround.

### D7. UI e2e trigger

UI e2e runs on every PR to `main` and is a required check. Its `.e2e/` folder is uploaded as an artifact on failure. Remove `tests/example.e2e.ts`: it timed out on a cold `next dev` compile and adds nothing over the real suites.

### D8. Runtime pins

Add `.nvmrc` with `24` and root `"packageManager": "pnpm@10.32.1"` so CI and local machines agree. `concurrency: { group: ci-${{ github.ref }}, cancel-in-progress: true }` cancels superseded PR runs. `permissions: contents: read`.

### D9. Baseline fixes

Each baseline item is fixed test-first where a test applies:
- `tsc` errors: fix the types at `review-fixes.test.ts:230` and `history-anonymity.e2e.test.ts:116`; proof is `tsc --noEmit` at 0 errors.
- Frontend lint warnings: fix them; proof is `eslint --max-warnings 0`.
- `safe-fetch.test.ts`: the tests use a 1 s fetch timeout against a local server; under parallel load the server or DNS stub is slow to answer. Make the timing deterministic (fake timers or a larger per-test timeout with a stubbed resolver) instead of raising a global timeout. Proof: 20 consecutive runs under `--maxWorkers=4` with another suite running, no failure.
- `seed-e2e.ts`: open its connection with `TimeZone=UTC` the way `connectUtc` does for the backend, with a test that the seeded timestamps match the backend's view.
- Fix every baseline item; no allow-list and no `continue-on-error`.

## Risks / Trade-offs

- [Estimated times are guesses from local runs] → measure on the first green run, record them in the CI doc, revisit sharding.
- [Backend boot needs a variable not covered by D3] → the first `backend-e2e` run fails fast at startup with the missing key; add it as a non-secret test value.
- [Postgres 18 minor upgrade changes behavior] → pin the exact minor; bump in its own PR.
- [Hidden flakes appear once tests run on every PR] → no retries by default; a flake gets an issue with `needs-triage` and a fix, or one documented `retry` on that test only.
- [UI e2e is slow or flaky at first] → inspect failure artifacts and measure runner times; the check is required.
- [Developers on PostgreSQL 17] → docs state 18; the migration suite's failure on 17 is the expected signal.

## Migration Plan

1. Land baseline fixes and the docs pin first, verified locally against Postgres 18.
2. Land `ci.yml` in the same PR; the PR itself is the first CI run.
3. After the PR merges, the owner protects `main` and requires all six checks.
4. Rollback: delete or disable the workflow file; no application state is involved.

See the owner decisions in `proposal.md`.
