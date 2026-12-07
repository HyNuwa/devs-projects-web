## 1. Discovery and publication
- [x] 1.1 Recompose landing context, subject header/summary, filter chips and entry columns while preserving real data and URL state.
- [x] 1.2 Recompose form choices, tips and publication placement; retain compact shell and sticky mobile publish.
- [x] 1.3 Recompose full entries, known-fact tiles and inline real actions with the pink invitation.

## 2. Verification and delivery
- [x] 2.1 Observe focused RED/GREEN and run frontend unit tests, lint, typecheck, build and strict OpenSpec validation.
- [x] 2.2 Capture before/after desktop and mobile comparisons and kero measurements, including empty, error and signed-out states; fix confirmed failures.


## Verification evidence
- Focused RED: missing segmented strip, missing writing-tips component and publish controls outside their section. Focused GREEN: 23/23 tests.
- Frontend suite: 149 files, 1308/1308 tests passed. A later concurrent focused run hit two exam-form timeouts; the isolated single-worker recheck passed all 29/29 exam tests. No test timeout was weakened.
- Mobile chip selection and retained detail writing actions: 47/47 tests passed.
- Frontend lint, TypeScript and production build passed. OpenSpec strict validation passed.
- Kero: 26 screen/viewport measurements at 1440x900 and 390x844; zero hard failures, zero low text/control contrast and zero undersized targets. Includes empty, signed-out and induced network-error states. Full data remains in off-repository PR assets.
- Existing registered illustrations reused; no new art or provenance entry required. App-shell's compact writing header retained as required by its specification.
- Native assessment: medium, review_due=false (under_budget); no review transaction started.
- No helper workers were launched because the dispatch explicitly prohibited them. Verification ran directly with ignored local logs. Engram writes were denied because the host session is unregistered.
- Delivery is one PR as explicitly requested; no merge or archive is authorized. PR readiness remains pending below.


## Delivery
- PR: https://github.com/HyNuwa/devs-projects-web/pull/225. Readiness is tracked by its live checks and mergeability, not by an implementation checkbox.
- Initial candidate 418a889 passed all six CI jobs. The compact-summary follow-up has its own focused test evidence (32/32 summary/page/panel tests and 18/18 summary tests with the disclosure regression). Final CI remains the delivery gate.
- Compact mobile figures reveal the remaining metrics through the approval tile, avoiding a separate row before the list while keeping the details available.
