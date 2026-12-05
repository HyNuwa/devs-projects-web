## ADDED Requirements

### Requirement: Recover a failed notice list
Clasificados SHALL offer a retry when the notice list request fails. Retrying SHALL keep the active URL and in-progress form edits, and SHALL refetch only the notice list. Reapplying unchanged filters after failure SHALL also refetch the list.

#### Scenario: Retry the failed notice list
- **WHEN** a notice list request fails and the visitor activates its retry action
- **THEN** the listing shows loading and requests the same results without resetting the filter form

#### Scenario: Reapply unchanged filters after failure
- **WHEN** a notice list request fails and the visitor applies the same filters
- **THEN** the listing makes a new request without requiring a URL change
