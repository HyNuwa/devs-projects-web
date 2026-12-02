## Why

Changing an account's role in the database must change its authorization on the next request, without waiting for its access token to expire.

## What Changes

- Use the account's current database role for access-token authentication on both required- and optional-session routes.
- Cover role changes during an existing session on the admin user list and classified photo route.

## Capabilities

### Modified Capabilities
- `security/authentication`: Access tokens establish identity; the current account role determines authorization.

## Impact

NestJS JWT strategy and backend authorization tests. No database migration or access-token format change.
