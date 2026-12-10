## Implementation

- [x] 1. Add failing tests for private preview/page behavior and bounded page sizes.
- [x] 2. Implement the header panel, shared news presentation and private noindex page.
- [x] 3. Verify frontend tests, lint, types and production build; record exact results.
- [x] 4. Capture real desktop/mobile evidence and state any untested paths.
- [x] 5. Complete independent correctness review and fix confirmed findings.

## Tooling notes

The snapshot has no OpenSpec CLI, and `/opt/.devin/binaries/devin` is the editor launcher, not the `devin -p` worker CLI. Use the repository's spec-driven artifact structure directly and run the documented pnpm checks from the shell; disclose this substitution in the handoff. The end-to-end implementation request takes precedence over the proposal skill's planning-only stop.

## Verification results

- Red: new page suite could not import the missing page; the full-page client test failed because the existing client always sent `limit: 3`.
- Green after review: frontend Vitest 165 files / 1416 tests, including red/green regressions for public/private 401 handling, pagination focus and disappearing pages.
- `pnpm --filter frontend lint`, `pnpm --filter frontend exec tsc --noEmit` and `pnpm --filter frontend build`: exit 0. Build emitted the existing workspace-root/lockfile warning.
- Browser verification uses a throwaway PostgreSQL 18 database and real authenticated API with synthetic records; the first pass identified a 1024px overlap, fixed by the two-row header.
- Final Chrome retest passed: initial focus retained, keyboard pagination focus restored, context-specific 401 behavior, 44px mobile home target and out-of-range recovery. Live follow/unfollow refresh and PDF rendering remain untested in the browser.
- Independent delta review approved; native review found no remaining findings on c59b42a. The optional repository-wide design-token checker reports eight pre-existing violations in unchanged files outside this change.
