## Decisions

- Show the shared `ErrorState` with its default-size outline retry button. HTTP 404 and the API's HTTP 400 for an invalid notice identifier keep the unavailable state without retry.
- Scope detail state to the notice and viewer. Retrying clears the current error and refetches the same detail without changing the URL; ignore results from superseded requests.
