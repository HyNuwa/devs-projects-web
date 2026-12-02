## Context

`GET /ranking/monthly` and `GET /ranking/monthly/me` each calculate standings. The viewer's place may be outside the returned ten rows, so it cannot be derived from the public response.

## Decisions

- Add authenticated `GET /ranking/monthly/viewer` returning `{ ranking, me }`. Keep existing endpoints unchanged for anonymous and legacy consumers.
- Resolve the career before reading point movements: explicit selection, the viewer's oldest active plan, the first career of the ubicación supplied by the panel as a fallback ID, then the global first published career.
- Project both results from the same standings; don't persist or share rankings between requests. Keep user IDs out of the response.
- On a failed authenticated read, load the public ranking for the selected or ubicación career (or let the API default) without redirecting on a 401.
