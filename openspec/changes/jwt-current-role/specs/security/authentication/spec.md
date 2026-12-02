## ADDED Requirements

### Requirement: Access-token authorization uses the current role

After verifying an access token, the API SHALL use the current role of the account identified by the subject, not the role in the token. This SHALL apply to both required-session and optional-session routes.

#### Scenario: Demoted admin requests the user list
- **WHEN** an admin account is demoted to USER and then uses its existing access token to request the admin user list
- **THEN** the API denies access with 403 without requiring a token refresh

#### Scenario: Demoted admin requests a non-public photo
- **WHEN** a demoted account uses its existing access token to request a non-public classified photo it could only see as an admin
- **THEN** the API responds with 404 without requiring a token refresh
