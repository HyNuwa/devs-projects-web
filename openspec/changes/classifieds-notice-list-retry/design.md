## Decisions

- Use the shared `ErrorState` with an outline retry button, like the other list errors. Retry only the notice list using the active URL, without submitting or resetting in-progress form edits.
- Include a retry attempt in the list request identity so a retry enters the loading state and can settle without URL navigation.
- If a failed list's applied parameters match the current URL, retry in place regardless of parameter order. Changed parameters still navigate normally, including resetting pagination when submitting filters.
