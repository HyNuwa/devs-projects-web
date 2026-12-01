# Organizadores de eventos

## Why

Eventos already gives the community a place to publish, but a student cannot tell whether an agrupación actually backs an evento or follow the agrupaciones they care about. Change 6b adds this distinction and completes the event reputation rules deferred by `eventos-nucleo`.

## What Changes

- Let an agrupación request verification with an official contact. Staff can review requests, authorize verified publishing and withdraw verification; the responsible account manages publishing members. Record the decisions in Historial.
- Let members publish on behalf of verified organizadores without changing who authored an evento or bypassing revisión previa. Show verified backing on event cards and the ficha; community eventos retain their existing attribution.
- Let signed-in viewers follow or unfollow verified organizadores on the ficha and find their public upcoming eventos. Do not add notifications or invent the deferred Mochila surface.
- Grant `EVENT_PUBLISHED` (5 points, at most four per month), `EVENT_POPULAR` (5 points for reaching 20 Me interesa, once per evento) and `HOST` (Anfitrión). Keep reputation on the signed author account, subject to the existing ledger, sanctions and withdrawal rules.
- Do not change flyer retention, handling of casos for deleted content, description search, UI e2e seeding, or other maintenance follow-ups in PRs #152 and #154.

## Capabilities

### New Capabilities

- `events/organizers`: Verification, responsible accounts, publishing membership, and following an organizador.

### Modified Capabilities

- `events/publishing`: Signed publishing with optional verified backing.
- `events/discovery`: Verified backing on cards and a followed-organizers filter.
- `moderation/cases`: Organizer verification work in the panel and auditable decisions.
- `reputation/points`: Event publishing and popularity movements.
- `reputation/badges`: Anfitrión criterion.

## Impact

Additive Prisma migration for organizers, memberships, follows and reputation/audit values. Existing eventos stay signed community eventos. The NestJS events, moderation and reputation services, and the Next.js event form, ficha, discovery and moderation panel gain the corresponding behavior; existing event rules and public visibility remain in effect.
