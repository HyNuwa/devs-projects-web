## Decision

Take a PostgreSQL `FOR NO KEY UPDATE` lock on the material before checking visibility or changing a rating. Inside the same read-committed transaction, upsert the user's rating, aggregate the material's ratings, and update the stored average and count. The next writer to that material sees the previous writer's committed ratings. Writers on unrelated materials do not share a lock.

Recompute from rating rows instead of applying a delta to the stored summary: the latter would preserve any stale values left by the old race. An affected material's next successful rating write refreshes its summary.

## Verification

Use a PostgreSQL statement trigger in the regression test to pause the first request at the summary update, after it has calculated its aggregate. The old second request can commit behind the gate before the stale first update overwrites it; the corrected second request waits for the first transaction instead.
