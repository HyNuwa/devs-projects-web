## ADDED Requirements

### Requirement: Only supported sign-in methods are offered
The sign-in and registration pages SHALL offer only the methods the backend supports, which today is email and password. They SHALL NOT show buttons for other providers (such as Google, Discord or GitHub) until the backend supports them.

#### Scenario: Sign-in page
- **WHEN** a visitor opens `/auth/login` or `/auth/register`
- **THEN** the only way to continue is the email and password form, and no provider button is shown
