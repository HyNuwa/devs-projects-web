## Implementation

- [x] 1.1 Add focused regressions and verify failures for compact navigation, absent preview context, styled faculty selection, and moderation heading order.
- [x] 1.2 Fix navigation width/targets, metadata joining, shared faculty select, and shared moderation ordering.
- [x] 1.3 Synchronize upload focus tests with open/autofocus state and run the focus regression 30 times.

## Verification and delivery

- [ ] 2.1 Capture before/after and concept at 1440×900 and 390×844; measure changed screens and empty/error/signed-out states with kero.
- [x] 2.2 Run lint, typecheck, unit tests, production build, and `openspec validate ui-parity-follow-up --strict`.
- [ ] 2.3 Push one PR with Spanish evidence and assets on an orphan branch; wait for green CI and mergeability without merging.

## Evidence

- RED: 11 failed / 82 passed across five focused files before production edits.
- GREEN: 93/93 focused tests; full frontend suite 155 files / 1355 tests passed in 540.68s.
- Focus containment/restoration: 30 independent runs, 30 passed, 206.40s. The initial repeat command had an invalid config path and never executed tests; corrected runs are logged separately.
- Frontend lint, typecheck, production build and strict OpenSpec validation: exit 0. Backend build: exit 0. Existing workspace-root warning remains.
- Kero: initial 24 normal and 46 empty/error/signed-out viewport measurements, no hard faults or undersized visible targets. Full reports and screenshots stay outside the source tree.
- Implementation and verification were performed inline as explicitly required by this dispatch (no helpers). No permission, API, persistence or dependency changes.

