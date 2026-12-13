## Context

`scope=all` opts out of automatic Materia promotion. The selected Materia is a separate URL-backed filter, but the materials request builder discards it when that scope is active.

## Decision

Use the explicit subject ID for all-subjects requests without dropping the search text. Preserve existing exact-match behavior outside all-subjects mode. The public materials endpoint already combines the subject ID and search text.
