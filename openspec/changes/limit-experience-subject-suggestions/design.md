## Decisions

Use an optional `scope=subjects` on `GET /discovery/suggestions`. The general `GET /subjects` is an unfiltered catalogue list, so it cannot preserve the bounded query, search ordering and facultad filter. The opt-in reuses exactly the same subject query and mapping, but skips all other lookups and returns their groups empty. Without the parameter, all existing groups are fetched in parallel as before.

Set the scope in the shared Experiencias search component so the landing, write chooser, retries and global fallback all use it. Keep the current debounce and facultad behavior.
