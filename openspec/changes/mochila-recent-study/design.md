## Context

PR #236 supplies private read states, subject follows and the Mochila layout. Materials are opened through MaterialPreviewDialog and the full MaterialDetail page; both fetch the public material contract. Public material reads already reject deleted/nonpublic content. See proposal.md for motivation.

## Goals / Non-Goals

Add bounded owner-only reading history without mutating public GET requests, leaking account activity or changing existing viewer behavior. No scroll/page-position restoration, analytics, notification system or anonymous history is introduced.

## Decisions

- Use a user/material composite-key relation with openedAt and account/material deletion cascades. The coordinator confirmed: “keep only the 20 most recently opened distinct materials per user, show the latest 3, delete older rows. Also drop a user's rows when the material is removed or the account is deleted.” A distinct upsert preserves that bound; an append-only event log would retain unnecessary private activity.
- Add authenticated `POST /materials/:id/study-view` and `GET /me/study-history`. The session selects the owner, never caller-supplied IDs. The read is private/no-store and returns at most three currently public entries with only the card/preview metadata needed by Mochila. Public profile/material responses are unchanged.
- Serialize a user's record/prune transaction with the repository's PostgreSQL advisory-lock pattern. Lock the public material row FOR SHARE before writing, so a concurrent removal waits for the view transaction and its cleanup cannot miss a newly inserted row. A plain unlocked visibility check could race with removal.
- Timestamp after acquiring locks, upsert the distinct material, then delete entries outside the newest 20 using deterministic openedAt/materialId ordering. No unbounded activity read or per-entry query is needed.
- Add a reversible material-update cleanup trigger for soft deletion or REMOVED status, plus foreign-key cascades for hard material/account deletion. This covers author, moderation and future write paths atomically without scattering cleanup across unrelated services. Temporarily hidden entries remain private storage but are excluded from the available continuation list; removal deletes them permanently, even if restored later.
- Use a small nonblocking client hook after a public material has loaded in either viewer. It records only signed-in opens, not closed dialogs, list/prefetch reads or failed material reads. Background failures never redirect public readers or block existing controls.
- Reuse MaterialCard with composable optional action and header-aside slots rather than duplicating its layout or adding boolean modes. Existing callers retain the default Ver action; Mochila composes a shared primary Continuar button and the existing preview dialog. Closing the dialog refreshes the history order.
- Refresh the history without replacing ready cards by a loading state when the dialog closes, preserving its real focus-return target while updating order. Ordinary retry still exposes loading/error states.
- Fix the six preexisting full-page control-contrast failures discovered by the required baseline audit, using local token/focus/target changes rather than redesigning the page or changing rating behavior.
- On public metadata failure, render unknown helpfulness and unavailable ratings rather than inventing zero or leaving a loading message forever; independently loaded comments retain their real query result.
- After close-time refresh, focus the retained continuation action or the retry control on failure, falling back to the section if the item was removed.
- Render the section before Guardados in the main column, with three desktop cards and a single mobile column, real opened times, illustrated empty state and independent error/retry behavior. Account-keyed Dashboard prevents cross-account state reuse.

## Risks / Trade-offs

- Sensitive activity and retention -> HTTP tests prove authentication, owner separation, unavailable-content rejection, exact distinct retention and latest-three order; no owner selector is accepted.
- Concurrent opens/removal -> real PostgreSQL concurrent requests, material-row locking and cleanup tests prove bounds and absence after restoration.
- Database trigger -> migration tests prove up/down/up, soft/removal/hard cleanup, account cascade and preservation of preexisting content rows on PostgreSQL 18.
- Shared card action -> existing default actions are pinned alongside the new continuation slot; viewer tests verify no changes to existing save/helpfulness/read behavior.
- Tracking is best-effort under network failure -> failed writes do not fabricate history or disrupt reading; the Mochila read still distinguishes unavailable data from an empty list.

## Migration Plan

Apply the additive relation, indexes, foreign keys and cleanup trigger. No existing activity is backfilled or invented. Rollback drops the trigger/function and its new table only. Test this in a rolled-back disposable PostgreSQL 18 schema before delivery.

## Delivery

PR3 bases on `HyNuwa/ui-parity-mochila-subjects` at `c07a22f` (#236), whose six CI jobs passed in run 48170407985 and whose mergeability was CLEAN. Use the existing workflow_dispatch for the stacked base; do not modify CI, merge or archive OpenSpec in this slice.
