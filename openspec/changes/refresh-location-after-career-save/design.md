## Context

The profile updates its own career list from the save response, while the header uses a separate location store initialized once for the signed-in session.

## Decisions

- Publish the saved career list to the location store using the successful response, without a second request.
- Keep the explicit device choice separate from the default derived from the first carrera cursando.
- Prevent a pending initial career fetch from replacing the list returned by a newer save.
