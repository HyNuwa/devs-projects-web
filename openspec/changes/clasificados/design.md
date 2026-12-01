## Context

Eventos already implements a scoped contribution that passes through publication policy, cases and Mis envíos. Clasificados shares that lifecycle but adds an independent availability state, private contact and photos that must not be served from the public uploads tree.

## Goals / Non-Goals

Use the existing account guards, moderation case workflow and faculty scoping. Make every public read respect one availability predicate. Do not change behavior of legacy targets or introduce background emails, ratings or transactions.

## Decisions

1. **One notice, discriminated by intent.** Store one author, faculty, title, description, intent and contact per notice. Use intent-specific validation for sale/request and tutor offer/request fields; use catalog IDs for materia filters rather than free-text joins. Store photos and saves separately; each save has a unique user/notice key. One common target keeps moderation and discovery from having to fan out across subtypes.
2. **Availability is separate from moderation.** Derive expiration at read time from one deadline; persist pause/sold separately from the publication status. The public predicate combines those values with the existing moderation visibility rule and deletion flag. Do not add a scheduled state transition; tutoring confirmation is an author-facing prompt on the current deadline. A deliberate author renewal starts a new 30-day period, while an ordinary edit does not.
3. **Risk and concurrency.** Reuse the shared publication policy and the event precedents of five creations per rolling 24 hours and known URL shorteners. Apply strict validation and normalized duplicate matching to active notices. Serialize author checks and use the same report-advisory-lock then target-row-lock order wherever writes conflict. Do not change the existing handling of deleted targets with open cases.
4. **Private data is fetched separately.** Public DTOs project no contact values and no filesystem paths. A contact request requires a signed-in viewer and rechecks public availability; construct the channel link from validated structured values. Photos live outside static uploads and are streamed through a notice-aware route with no shared caching. Authorized author and scoped staff access uses the same explicit protections even if a notice is not public.
5. **Discovery.** Follow the existing location model: prefer the viewer's faculty/career when known, allow browsing the university context, and group notices within the shared search. Fold titles, descriptions and query consistently, refuse empty folded search terms, and bound results. Reuse the existing focus shell, navigation and Spanish form feedback.

## Risks / Trade-offs

- Visibility can drift between feed, photo, contact, saved and search reads → exercise all paths against the same expired, paused, removed and pending notices.
- Local file writes are not transactional → validate before writes, clean up failed replacements, and read previous paths while the relevant row is locked.
- A paused or expired notice can have an existing moderation case → availability does not resolve those cases or erase the audit trail.

## Migration Plan

Deploy the additive schema before running the API; there is no backfill. Roll back application code without dropping existing notices or stored photos. Archive the spec deltas only after the implementation PR merges.
