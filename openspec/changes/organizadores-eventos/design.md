# Design

## Context

`Event.authorId` is the identity used by editing, Mis envíos, review, reports and appeals. Ficha currently returns the author's public profile as `organizer`. Discovery constructs entries from SQL in `EventListingService` and `event-entries.ts`. Me interesa updates a unique mark and the event-level count in one transaction. The moderation history and points ledger are append-only under normal product actions.

## Goals / Non-Goals

Keep authorship, event visibility and existing API fields compatible; add verified backing as a separate relation. Reuse the existing active-account, staff-role and facultad-scope conventions. Do not introduce an organizer feed service, a new notification channel or an organization-owned reputation balance.

## Decisions

1. **Use an agrupación record as the verification request and the durable identity.** Store name, facultad, responsible user, official contact, verification state, decision reason and timestamps. Publishing memberships and follows use unique (organization, account) pairs. The responsible user is inherently eligible while verified, rather than a removable publishing member. The first release does not provide responsibility transfers or reopening a rejected/revoked request; do not auto-remove responsibility as a moderation member action.
2. **Separate author from backing.** A nullable organization foreign key on eventos defaults to null. Optional organizer selection is a create-time API field (including the JSON part of multipart); PATCH must not be able to change it. Verify membership and status inside the event create transaction, and serialize verification withdrawal, member changes, follow writes and create on that organizer. Keep the author lock and existing event review locks. Organization state is read at projection time: revocation keeps the association for accountability but does not show a badge or followed result. Do not bulk-update event statuses, reassign authors, or make an unaudited authorization change.
3. **Keep public and staff projections separate.** Keep the existing ficha `organizer` author shape and add optional verified backing, with safe aggregate counts and only the viewer's own follow state. Listing, Destacado and calendar filtering all use the same current verification predicate. The follow UI returns signed-out viewers to the same ficha; the followed filter shares the listing query and URL parsing. Existing Próximos events for Portada stay editorial/discovery content, not a substitute for the deferred personalized Mochila block.
4. **Reuse the staff panel and immutable history.** ADMIN/SUPERADMIN review and revoke; scoped moderators can remove a publishing member, not verify and not see contact information. Add organizer audit actions and a target reference without an FK in the history, following durable event-history references. Store a safe target label, reason and acting account, and apply facultad scope on moderator removals. The staff UI and backend use the same role boundaries, but backend guards and transactional scope checks are authoritative.
5. **Integrate with existing reputation rules.** Event-owned point reasons use the event ID and signed author with `PointLedger`; use the existing Jujuy month helper and per-account ledger lock for the publication cap. Route direct publication, approval, restoration, retiro and deletion through the same event award/reversal rules. In the interest transaction, serialize the current-public check and mark/count on the event row and award only on the qualifying increase. That prevents both threshold races and an award after a concurrent retiro. Keep the event/report/ledger lock order consistent with existing moderation flows. Once a popularity movement is awarded, unmarking does not erase it; only the badge, computed from current badge snapshot inputs, can drop below threshold. Rebuild must preserve the state of issued event movements, including awards that survive an unmark, rather than guessing historical eligibility from current marks.
6. **Avoid retroactive event point grants on deploy.** Dates of historical approval, threshold crossing and author eligibility cannot be reliably reconstructed from current counts. Existing qualifying eventos may count for the badge under the current snapshot rules, using the repo's retroactive badge flow rather than triggering a points backfill.

## Risks / Trade-offs

- Verified backing could imply content approval → keep the same review and moderation policy, and make the label about the organizer only.
- Concurrent writes could outlive a stale authorization check or create multiple awards → lock and recheck in transaction; test both ordering cases and repeated requests against real PostgreSQL.
- Auditing a request could leak its official contact → do not copy contacts into history, public response schemas, or scoped member-removal responses.
- The points rebuild could discard live-event awards → keep them in the ledger and include the balance in the rebuild before recalculating.

## Migration Plan

Apply an additive, PostgreSQL 18 migration before deploying the API: organizer, membership and follow tables and indexes, nullable event backing, an organizer audit target and actions, event point reasons, and the Anfitrión catalog row. There is no attribution backfill. Test forward migration against an existing signed event and document a rollback. An application-only rollback can keep the additive database changes; removal of organizer data after real use requires a separate data-preservation decision.
