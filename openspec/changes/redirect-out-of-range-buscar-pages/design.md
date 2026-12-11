## Context

The public materials endpoint returns an empty slice and the count for the full filtered result set when the requested offset is too large. Buscar uses the empty slice to show its empty state and hides pagination when there are no rows.

## Decision

Recover in Buscar, not in the shared materials endpoint. Use the returned total and page count to detect a stale page before rendering the response. Replace only the page parameter in the current URL, omitting it for page one as Buscar's existing links do. Let the URL-driven search load the corrected page normally. If the result set is truly empty, keep the current empty-state behavior.

Keep the shared endpoint's response contract as-is. Cap only the internal offset at the largest safe integer so a page number that Buscar accepts cannot overflow Prisma's number serialization before the endpoint returns the pagination metadata.
