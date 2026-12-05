## Context

`SubjectHub` currently puts an empty array into the materials list after a rejected request. The list cannot distinguish that from a successful request with no items.

## Decision

Track the outcome of the materials request independently of the materia header and experience summary. Render the shared loading and error panels, and call the same materia-scoped request when the user selects «Reintentar». Only successful results reach the list's existing empty states.
