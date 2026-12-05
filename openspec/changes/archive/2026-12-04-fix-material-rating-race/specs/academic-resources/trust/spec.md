## ADDED Requirements

### Requirement: Consistent material rating summary

The system SHALL commit a material rating and its recalculated star-rating count and average atomically. The count SHALL reflect one rating per user for that material, and the average SHALL reflect those ratings at the stored precision.

#### Scenario: Different users rate the same material concurrently

- **WHEN** distinct users successfully rate the same material concurrently
- **THEN** the stored count and average reflect all their ratings once the requests finish

#### Scenario: One user changes a rating concurrently

- **WHEN** a user successfully submits concurrent changes to their rating of a material
- **THEN** the user still contributes one rating to the stored count and the average reflects the rating that was retained
