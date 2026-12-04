## Context

`GET /subjects/:code` returns the subject, an alias redirect for a renamed code, or a 404. The Experiencias SSR client already handles those responses and forwards the original query on redirects.

## Decision

Use that client directly and omit the separate `GET /subjects/:code/current` call. Leave the latter available to the Materias page, which does not fetch the full subject on the server.
