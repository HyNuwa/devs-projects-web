## Why

The owner's review of PR #217 found undersized error art, missing mobile hero cats, and unstable classified filter alignment. The goal remains: "la app deberia asemejarse lo mas posible al concepto que tenia de la UI".

## What Changes

- Enlarge the shared server-error illustration without changing retry behavior or permission/preview icons.
- Show the existing Experiencias and Clasificados hero illustrations in compact mobile compositions, preserving access to search and results.
- Align classified filter labels, controls and submit actions; reserve catalog feedback space during loading and recovery.
- Verify real page states at 1440x900 and 390x844 and publish evidence on an orphan assets branch.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `frontend/visual-identity`: compact discovery hero art, balanced server-error illustration and stable filter rows.

## Impact

Frontend presentation and regression tests only. No API, authentication, stored data, dependency or approved C1–C9 decision changes. One PR; archive deferred to a separate PR after merge.
