## 1. Backend additive fields on GET /me/badges

- [x] 1.1 Write failing test in `apps/backend/test/badges-api.e2e.test.ts` expecting `description` and `nextTier` on `GET /me/badges` `earned` items (tiered and non-tiered).
- [x] 1.2 Return `description` and `nextTier` on `earned` items in `MyBadgesService.list` (`apps/backend/src/modules/ranking/badges/badges.controller.ts`).

## 2. Frontend BadgeEarnedDialog & BadgesSection integration

- [x] 2.1 Update `EarnedBadge` type in `apps/frontend/src/lib/badges-client.ts` with optional `description` and `nextTier`.
- [x] 2.2 Write tests for `BadgeEarnedDialog` (`apps/frontend/src/components/progress/BadgeEarnedDialog.test.tsx`) covering rendering, reduced motion, cosmetic unlock callout, featuring via `saveMyProfileCustomization`, full featured slots, already featured, private `ojo-atento`, multi-badge queue stepping, and API error handling.
- [x] 2.3 Implement `BadgeEarnedDialog` (`apps/frontend/src/components/progress/BadgeEarnedDialog.tsx`) using Radix Dialog and canonical design tokens only.
- [x] 2.4 Integrate `BadgeEarnedDialog` into `BadgesSection` (`apps/frontend/src/components/progress/BadgesSection.tsx`) for auto-open on unseen earned badges and click-to-open on any earned badge, and update `BadgesSection.test.tsx`.

## 3. Verification & Evidence

- [x] 3.1 Run backend lint, typecheck, unit, and PG18 e2e tests; run frontend lint, typecheck, unit tests, `verify:design-tokens`, and production build.
- [x] 3.2 Verify in Chromium against isolated PG18 and production build; capture before/after screenshots at 1440px and 390px and clean up throwaway services.
