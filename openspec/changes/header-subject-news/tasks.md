## Implementation

- [x] 1. Add failing tests for private preview/page behavior and bounded page sizes.
- [x] 2. Implement the header panel, shared news presentation and private noindex page.
- [x] 3. Verify frontend tests, lint, types and production build; record exact results.
- [ ] 4. Capture real desktop/mobile evidence and state any untested paths.
- [ ] 5. Complete independent correctness review and fix confirmed findings.

## Tooling notes

The snapshot has no OpenSpec CLI, and `/opt/.devin/binaries/devin` is the editor launcher, not the `devin -p` worker CLI. Use the repository's spec-driven artifact structure directly and run the documented pnpm checks from the shell; disclose this substitution in the handoff. The end-to-end implementation request takes precedence over the proposal skill's planning-only stop.

## Verification results

- Red: new page suite could not import the missing page; the full-page client test failed because the existing client always sent `limit: 3`.
- Green: frontend Vitest 165 files / 1410 tests; focused header/news/Mochila regression coverage 4 files / 28 tests (including the header layout fix).
- `pnpm --filter frontend lint`, `pnpm --filter frontend exec tsc --noEmit` and `pnpm --filter frontend build`: exit 0. Build emitted the existing workspace-root/lockfile warning.
- Browser verification uses a throwaway PostgreSQL 18 database and real authenticated API with synthetic records; the first pass identified a 1024px overlap, fixed by the two-row header.
