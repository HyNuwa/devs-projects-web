## ADDED Requirements

### Requirement: Recover the tutoring subject picker
The tutoring notice subject picker SHALL distinguish loading, failure and ready states. A subject catalog failure SHALL offer an inline retry without clearing the draft.

#### Scenario: Retry subjects while drafting a tutor notice
- **WHEN** the subject catalog fails while an author drafts a tutoring notice
- **THEN** the form shows an error by the subject picker and the author can retry and select a subject without re-entering the draft
