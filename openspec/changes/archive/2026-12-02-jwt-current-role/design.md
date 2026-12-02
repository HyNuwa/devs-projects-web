## Decision

Resolve the account by the verified JWT subject in the shared Passport JWT strategy. Select only the actor fields by primary key, with no cache, so a committed role change takes effect on the next request. Reject tokens for missing accounts. Both the global required-session guard and the optional-session guard already use this strategy; their existing unauthorized and anonymous behavior stays intact.

For classified photos, omit the notice visibility filter for all-faculty moderation scope. Prisma ignores an empty object inside `OR`, so the prior filter did not grant the moderation access that scope specifies.

## Scope

Do not change suspension or contribution rules, refresh-token behavior, or the access-token format.
