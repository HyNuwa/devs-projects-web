## 1. Defensive plan reading

- [x] 1.1 Reproduce and fix the unsafe prompt framing in the Gemini request.
- [x] 1.2 Reproduce and fix daily cap overshoot against PostgreSQL with a lectura still in flight.
- [x] 1.3 Reproduce and fix invalid-response retries, bound all paid requests, and reject oversized PDFs before submitting them.
- [x] 1.4 Verify the affected backend suites and review the change.

## Verification evidence

- RED: the Gemini request was not valid JSON data, an invalid response caused two calls instead of one, and a 101-page PDF caused a call instead of zero.
- RED on PostgreSQL 18.1: the competing readings returned `[200, 429]` while the last slot was already in use; both must return 429.
- GREEN: backend Vitest 486/486, backend Jest 331/331, plan-reading and catalog-history endpoint tests 15/15 on PostgreSQL 18.1, backend ESLint and TypeScript clean.
- Final verification: all six GitHub Actions jobs and Devin Review passed on `3a4e73d` in [PR #158](https://github.com/HyNuwa/devs-projects-web/pull/158).
