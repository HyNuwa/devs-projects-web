## Why

The production backend can start with development mail defaults, so users may never receive verification or password reset emails when deployment configuration is incomplete.

## What Changes

- Reject missing or blank production mail settings at startup and name the settings to fix.
- Keep development and test mail defaults.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `security/authentication`: Require mail configuration before serving authentication requests in production.

## Impact

Backend environment validation, deployment documentation, and tests. No API or database changes.
