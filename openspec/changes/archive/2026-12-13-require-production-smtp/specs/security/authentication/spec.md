## ADDED Requirements

### Requirement: Production requires explicit mail settings

The backend SHALL reject production startup unless `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `FROM_EMAIL` are explicitly set and non-blank. Startup errors SHALL name missing settings without exposing their values.

#### Scenario: Production mail configuration is incomplete

- **WHEN** the backend starts in production with any required mail setting missing, empty, or whitespace-only
- **THEN** startup fails and the error names the missing settings

#### Scenario: Production mail configuration is present

- **WHEN** the backend starts in production with all required mail settings and otherwise valid configuration
- **THEN** configuration validation succeeds

#### Scenario: Non-production mail configuration is omitted

- **WHEN** the backend starts in development or test mode without mail settings
- **THEN** the existing defaults remain available
