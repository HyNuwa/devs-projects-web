## 1. Authentication and contribution

- [x] 1.1 Add regression coverage for guard return, registration/auth links, safe destinations and subject preselection; verify failures before implementation.
- [x] 1.2 Preserve safe auth destinations, including recovery email/reset, and retain validated editable subject context in upload.

## 2. Trust and retired forum

- [x] 2.1 Replace academic-approval copy in subject material sections and empty states.
- [x] 2.2 Remove forum pages, components, orphan demo/home pieces and misleading current product references; preserve live community features and historical migrations.

## 3. Verification and handoff

- [x] 3.1 Run focused and full frontend checks, recovery/backend tests, production build and OpenSpec validation; review the behavior diff.
- [x] 3.2 Record review outcome and prepare the validated PR handoff without merging.

## Review outcome and lifecycle closeout

- Devin CLI required unavailable authentication; checks ran locally and the integration's Devin Review supplied fresh review instead of the CLI reviewer. `graphify update .` was attempted, but its CLI and any existing graph were absent.
- Review confirmed two cases: dot-segment normalization could produce an external return URL, and delayed subjects could display a different value from the saved form state. Both were reproduced with failing regressions and fixed. Browser verification also caught and removed the controlled/uncontrolled selector warning.
- The reduced header's alternate auth links received the same safe return context; six regressions and the existing shell tests cover contextual, absent and unsafe destinations. Fresh Devin Review on `f056c9b` reported no findings.
- Full frontend verification: 129 suites and 1116 tests passed. Focused backend auth/mail tests, both production builds, TypeScript and OpenSpec validation passed. The initial CI failures were traced to test-first missing implementation, and the later unit failure to two stale navigation mocks; those mocks now include the hook the header uses.
- Desktop and 390 px verification used isolated synthetic data, with no publication. Local recovery/reset, a delayed subject catalogue, retired forum 404s and retained community areas passed. Real SMTP delivery and publication were intentionally not exercised.
- [Final browser recording](https://app.devin.ai/sessions/5be65c9ed2e545b2ae4f7e9cbafbed22?testRecording=93813b08-7d6d-4f63-b734-875c82ba3a3a).
- With the implementation checklist complete, the Lead approved syncing both delta capabilities and archiving this change as the post-checklist lifecycle step in the same PR. Merging remains subject to the user's approval.
