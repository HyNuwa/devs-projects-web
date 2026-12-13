## 1. Recover Reseñas and Finales pagination

- [x] 1.1 Reproduce a stale page on `/resenas` and `/finales` in tests, covering multi-page clamping, single-page `page` omission, and genuinely empty results.
- [x] 1.2 Replace out-of-range URLs with the last valid page in `CourseReviewDiscoveryPage` and `ExamExperienceDiscoveryPage` without dropping remaining query parameters.
- [x] 1.3 Cap the internal Prisma `skip` offset in `DiscoveryService.getCourseReviews` and `DiscoveryService.getExamExperiences` so huge accepted page numbers return pagination metadata instead of failing.
- [x] 1.4 Verify recovered `/resenas` and `/finales` results on desktop (1440) and mobile (390) with seeded data against PostgreSQL 18.
