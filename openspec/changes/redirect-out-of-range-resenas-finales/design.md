## Context

The public course-review and exam-experience discovery endpoints return an empty slice alongside the full filtered `total` and `totalPages` when the requested offset is beyond the last page. Both `/resenas` (`CourseReviewDiscoveryPage`) and `/finales` (`ExamExperienceDiscoveryPage`) treat any empty `data` slice as an empty listing and render pagination from the stale `state.page` and `results.meta.page`.

## Decision

Recover in `CourseReviewDiscoveryPage` and `ExamExperienceDiscoveryPage`, matching the pattern used in Buscar (`MaterialSearchPage`). Before storing the response in state, check `total > 0 && state.page > totalPages` and call `router.replace` with only the `page` parameter updated (omitting `page` when the target is 1, and preserving every other query parameter). When `total === 0`, keep the existing empty state untouched.

Keep both discovery endpoints' response contracts as-is. Cap only the internal Prisma `skip` value at the maximum 32-bit signed integer (`2_147_483_647`) so very large page numbers that the DTO accepts cannot overflow Prisma's integer validation before the endpoint returns the real `total` and `totalPages`.
