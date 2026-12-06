## 1. Access and recovery

- [x] 1.1 Pin new password visibility, requirements and presentation behavior with failing regression tests; preserve existing auth/redirect/rate-limit tests.
- [x] 1.2 Recompose login/register and verification/recovery/reset using the concept, responsive layout and honest benefits/steps.

## 2. Shared states and 404

- [x] 2.1 Pin state variants, recovery actions, caller retry and 404 search/links with failing tests.
- [x] 2.2 Register new owner illustrations; implement shared empty/error/connection designs and update contextual callers.
- [x] 2.3 Rebuild 404 with map cat, search and real suggested destinations.

## 3. Verification and delivery

- [x] 3.1 Run lint, typecheck, unit tests, design/asset checks, strict OpenSpec validation and production build.
- [x] 3.2 Capture before/after/concept comparisons and kero measurements at desktop/mobile for auth, 404 and shared cases; fix measured defects.
- [x] 3.3 Review the diff, publish screenshot assets outside the repo and prepare the Spanish PR evidence. Follow PR checks/reviews through green CI and mergeability as an external delivery checkpoint; do not merge or archive.

## Evidence

- Branch `HyNuwa/ui-parity-auth-404`, base `d02d82d` (`origin/main`); no open overlapping PR at start.
- Direct dispatched worker: no subagents/helpers, per dispatch instruction. Tests run locally with full logs in ignored `.audit-logs/` (exception to the default Devin test-run delegation).
- CodeGraph initialization did not finish; stopped its wrapper and used scoped source inspection. Engram project resolved correctly, but subsequent reads are blocked because the host session is unregistered; no invented session identity.

## Verification outcome

- New-rule RED: 15 failures in access/state/404 tests; one additional RED for the subject-scoped experience empty state.
- GREEN: 146 Vitest files, 1,281 tests passed (`vitest run --maxWorkers=4`, 287.76s). Initial suite failures were outdated assertions for the deliberately changed 404 heading/link and SVG-to-cat substitution; corrected and rerun.
- Frontend lint: 0 errors/warnings. Typecheck: exit 0. Production build: exit 0, 57.07s, after removing the temporary component-only route. Assets: 4 governed sources, 32 variants verified. Strict OpenSpec and diff whitespace checks pass.
- Kero: 20 desktop/mobile samples, zero hard faults; 0/438 text contrast failures, 0/30 control contrast failures, 0/254 small targets, zero text below 14px or horizontal overflow. Real keyboard focus: 84/84 application stops; 152 hover targets reached, six blocked by fixed bars/development overlay. Full forced-focus contrast remains unmeasured.
- Additional token check: seven identical baseline violations reproduced from `d02d82d` in temporary isolated source; outside this slice. Impeccable: 23 advisories, no blocker. Remaining Kero advisories concern inherited search headings/filter radii, conceptual spacing and touch-action defaults.
- Visual samples contain no fabricated records. Shared empty/error cases use a temporary component harness, removed before delivery; an unused/disconnected API port supplies actual failed-read states. No database, real credentials, paid API, deploy or Playwright dependency.
- Screenshot comparisons and JSON evidence published only on orphan branch `pr-assets/auth-states-concept-parity-20261206`, commit `5ed10a1eac85bdb68e301219982480a4afbf92cd`. Screenshots include 1440 and 390px for login, registration, recovery/reset/invalid link, verification, 404 and the shared state cases.
- Self-review: validation schemas, API payloads, rate-limit feedback and existing login/register/recovery return helpers remain intact; explicit retry callbacks are retained. Root UI e2e selectors follow the requested sentence-case sign-in action.
- Delivery checkpoint: PR creation, final CI/review outcomes and mergeability are recorded on the PR rather than in a source commit that would immediately invalidate its own CI result. Archive is deferred until after merge, in a separate PR.
- Risk: auth-form presentation and shared UI only; no session/security/persistence/dependency contract changes. Existing behavior is pinned by the auth, suspension, rate-limit, return-path, caller retry and full-suite checks.

## 4. PR review follow-up

- [x] 4.1 Give real empty-state callers contextual primary actions and compact context labels; no invented suggestion data.
- [x] 4.2 Apply backed error cases on preview, access guard, expired session/reset, oversized upload and offline notice; document unsupported cases.
- [x] 4.3 Remove the extra 404 field boundary, add auth eyebrows and place recovery next to its label; verify live password requirements and retain honest registration behavior.
- [x] 4.4 Capture desktop/mobile states and viewport-height 390px shell evidence, run kero and full local checks, and publish the revised assets/Spanish PR evidence. Final CI/mergeability remains an external PR delivery checkpoint, not a self-invalidating source commit.

Review constraints: same branch, no rebase, no force-push, no merge. Backend inspection confirms fixed persistent cookies (no remember-me option), registration returns to the existing destination (not a step-two route), and there is no resend-verification endpoint; no nonfunctional checkbox, continuation button or resend action will be invented.

### Review verification

- Observed RED: 6 failures across 4 focused files before implementing review fixes. GREEN: 147 files / 1,290 tests (`vitest run --maxWorkers=4`, 257.07s), plus focused preview, restriction, search, upload and expiry/validation tests. Production build 48.16s and typecheck pass.
- Empty callers now own their blue primary recovery. Classifieds distinguishes actual URL filters from an unfiltered empty: no meaningless clear action. Subject contributions keep their subject context; no invented suggestion chips.
- Real error integration: metadata/preview retry plus download, access-guard denial plus home, expired-session sign-in arrival preserving the safe destination, known invalid/expired reset-token messages plus new recovery, removable rejected oversized files preserving other fields, and the existing real account-restriction notice plus Normas. An unrelated 400 validation response does not masquerade as token expiry.
- Offline notice is a bottom bar in document flow, not a fixed overlay: it intrinsically reserves space, clears mobile navigation and preserves entered text through offline/online events. No new autosave claim or draft-storage mechanism.
- Password requirements: all five checks update live, with check icons and computed green `rgb(19, 98, 73)`; verified at both widths and in tests. No backend option supports a remember-me selector, required norms acceptance or mandatory step-two route; those controls are not invented. No resend-verification endpoint exists; the PR explicitly lists that unsupported action.
- Kero review: 30 samples at 1440x900 / 390x844, 0/887 text contrast failures, 0/55 control contrast failures, 0/493 small targets, zero horizontal overflow. The 22 core samples contain no text below 14px. Supplemental real classifieds/experiences pages retain 41 inherited sub-14px text advisories in surrounding copy/filters, not in new state content. Two inherited hard failures in experiences (a low-contrast label and a search field boundary) were corrected narrowly, without recomposing that page.
- Mobile viewport proof: BottomBar top 783px, bottom 844px; footer bottom <783px on both 404 and state examples, with the complete wave visible. The bar's mid-document position in a full-page screenshot is a capture artifact, not page positioning.
- Upload/preview before images come from an isolated source snapshot of `16aa7ff`, using the same temporary diagnostic routes and disconnected API, without real credentials, a database or invented public records. All temporary workspace routes were removed before build.
- Updated evidence is a normal child commit on the same orphan assets branch: `a01e13a0f14d28c1bce572bbe996756ae8cff0e8`. No screenshot enters the product branch. No rebase, force-push, merge or approval.
- Rollback boundary: this review commit can be reverted independently, restoring the already delivered `16aa7ff` candidate; tests/docs stay with their behavior. Risk: session-arrival presentation and shared UI only; authorization, cookie policy, validation, persisted data and draft storage are unchanged.

## 5. Preview file identity follow-up

- [x] 5.1 Replace the raw MIME/repeated material-title chip with a human format and real file size when known; omit it when neither is known. Preserve retry/download behavior.
- [x] 5.2 Cover known PDF/size and unknown metadata with regression tests; refresh desktop/mobile after/comparison images on the existing assets branch and remeasure the changed state.
- [x] 5.3 Run local lint, typecheck, tests, production build and strict validation; observe CI/mergeability as the final external delivery checkpoint, without merging.

### File identity evidence

- Request: "Show a human label instead (e.g. 'PDF' and the file name or size if known, like the concept's file chip), or drop the chip when there is no real file info."
- Root cause: the fallback rendered the raw MIME string uppercased and repeated the material title, which is not an original filename. It now uses recognizable format labels and a finite positive byte size from the actual material metadata; unavailable metadata never fabricates a filename or size.
- RED: three failures observed before implementation. GREEN: focused preview tests 25/25; full frontend suite 147 files, 1,292 tests, 265.58s. Lint passes without warnings. Production build passes in 29.48s after removing a stale generated dev validator referencing the deleted diagnostic route; no source workaround or temporary route ships.
- Two fresh Kero samples at 1440x900 and 390x844: 0/44 text-contrast failures, 0/2 control-contrast failures, 0/22 small targets, zero hard faults or horizontal overflow. Each reports one inherited 13px comments-retry label outside the file chip. Forced hover/focus states were not repeated for this narrow presentation fix.
- Updated after/comparison images and `preview-chip-audit.json` are published only on the same orphan assets branch, normal child commit `6c6f7288cc54de5f82e0ea895295b5f20287b244`. Screenshots use the actual preview component with an intentionally disconnected API: only the real PDF format is known, so the chip shows PDF alone.
- Risk: none for this follow-up: private file-chip presentation only, with existing retry/download tests retained. No backend, dependency, auth policy, stored data, route or public contract change.
