# security/authentication Specification

## Purpose

Keep sign-in and account recovery from telling anyone which email addresses have an account, and keep those addresses out of the logs.

## Requirements

### Requirement: Credential checks do not reveal accounts
Sign-in and «Apelar esta suspensión» SHALL do the same password check whether or not an account exists for the email. For an unknown email, the submitted password SHALL be checked against a fixed stand-in hash with the same cost as real password hashes, prepared once and not per request. The answer for an unknown email SHALL be identical to the answer for a wrong password: same status, same body, same headers.

#### Scenario: Unknown email
- **WHEN** someone signs in with an email that has no account
- **THEN** the password is still checked against the stand-in hash, and the answer is the same 401 «Credenciales inválidas» as for a wrong password

#### Scenario: Appeal with an unknown email
- **WHEN** someone submits «Apelar esta suspensión» with an email that has no account
- **THEN** the password is still checked against the stand-in hash, and the answer is the same as for a wrong password

### Requirement: Authentication logs hold no email addresses
Sign-in, sign-up, password recovery, email verification and «Apelar esta suspensión» SHALL NOT write a user-supplied email address to the logs, in any environment. A log entry SHALL record only the event and whether an account was found. Where a security log needs to correlate requests, it SHALL use a keyed hash of the normalized email, never the address. Mail delivery errors SHALL be logged without their recipient.

#### Scenario: Recovery for an unknown email
- **WHEN** someone asks to recover the password of an email with no account
- **THEN** the log records a recovery request with no account found, and the address appears nowhere in the logs

#### Scenario: Mail delivery fails
- **WHEN** sending a recovery email fails
- **THEN** the error is logged without the recipient's address

### Requirement: Access-token authorization uses the current role

After verifying an access token, the API SHALL use the current role of the account identified by the subject, not the role in the token. This SHALL apply to both required-session and optional-session routes.

#### Scenario: Demoted admin requests the user list
- **WHEN** an admin account is demoted to USER and then uses its existing access token to request the admin user list
- **THEN** the API denies access with 403 without requiring a token refresh

#### Scenario: Demoted admin requests a non-public photo
- **WHEN** a demoted account uses its existing access token to request a non-public classified photo it could only see as an admin
- **THEN** the API responds with 404 without requiring a token refresh

### Requirement: Only supported sign-in methods are offered
The sign-in and registration pages SHALL offer only the methods the backend supports, which today is email and password. They SHALL NOT show buttons for other providers (such as Google, Discord or GitHub) until the backend supports them.

#### Scenario: Sign-in page
- **WHEN** a visitor opens `/auth/login` or `/auth/register`
- **THEN** the only way to continue is the email and password form, and no provider button is shown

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
