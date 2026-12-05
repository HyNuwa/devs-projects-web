## ADDED Requirements

### Requirement: Recover a failed notice detail

The classified notice detail SHALL offer an in-place retry when a notice request fails, except when the notice is unavailable or the identifier is invalid. Changing the notice identifier or viewer SHALL start a fresh request without retaining the previous failure.

#### Scenario: Retry a temporary failure

- **WHEN** a notice detail request fails temporarily and the visitor chooses to retry
- **THEN** the detail refetches the same notice without navigation and displays the notice if the request succeeds

#### Scenario: Open an unavailable notice

- **WHEN** the API indicates that a notice is unavailable or the identifier is invalid
- **THEN** the detail shows «Aviso no disponible.» without a retry action

#### Scenario: Change the notice or viewer after a failed request

- **WHEN** the notice identifier or viewer changes after a failed request
- **THEN** the detail requests the notice for the current viewer and displays the new result instead of the previous failure
