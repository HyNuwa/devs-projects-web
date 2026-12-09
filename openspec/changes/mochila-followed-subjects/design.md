## Context

PR #235 provides the private Mochila shell. Materia pages already expose stable subject IDs, current codes and public statistics. Public visibility is defined by the existing moderation helper; subject follows and visit times do not exist yet.

## Goals / Non-Goals

Add private following and derived novelty without changing public response contracts, global notifications, academic plans or reputation. No content-publication timestamp is introduced.

## Decisions

- Add a user/subject composite-key follow relation, followedAt and lastViewedAt, cascading on account/subject deletion. Following an existing relation is idempotent and never resets its unread baseline. Unfollowing deletes only the current owner's relation.
- Add authenticated subject follow/unfollow and study-view actions plus a bounded owner-only list under `/me/followed-subjects` (6 per page, at most 30). Subject pages record a visit and read the personal follow state in one request; visiting never implicitly follows a subject.
- Advance lastViewedAt only when the new server timestamp is later, preventing an overlapping older request from reviving unread counts. No global counter or notification row is written.
- Count current public, undeleted material resources. Sum currently public new material, course-review and final-experience counts for novelty, with bounded grouped queries rather than a query per followed subject. Reuse `publicVisibility`, including its existing overdue-hidden behavior.
- The coordinator requested first-public time where already available. Material, CourseReview and ExamExperience have no such field; use the explicitly authorized createdAt fallback, not mutable statusChangedAt. Consequently, an older pending entry becoming public after the last visit cannot be identified as new by this fallback. Old restored entries do not gain a new novelty timestamp. Disclose this limitation in the PR.
- Reuse existing private-read states and shared tokens. Mochila lists followed subjects, their real counts, an unfollow action and a catalog entry point. The materia page offers an authenticated toggle; signed-out users get a sign-in return link. Private state remounts when the account changes.

## Risks / Trade-offs

- Private state and a new relation → HTTP integration tests prove authentication, owner isolation, idempotence, visit clearing and unchanged public responses.
- Timestamp ordering → conditional updates and a PostgreSQL regression for a newer existing view timestamp.
- Grouped count logic → fixtures independently cover visible resources, both experience types and excluded pending/removed/old restored content.
- Migration → up/down/up is tested inside a disposable schema on PostgreSQL 18, preserving existing rows; rollback drops only the new follow table.

## Verification seams

Use the repository's established public HTTP API seam, rendered frontend controls and disposable PostgreSQL migration seam. Observe RED before the behavior implementation, then verify focused tests, lint, typechecks, builds and CI. Capture before/after Mochila and the materia page at 1440x900 and 390x844, including empty/error/signed-out states, with kero measurement and orphan-branch assets.

## Delivery

PR2 bases on `HyNuwa/ui-parity-mochila-slice` at `2f0f9b9` (PR #235, six checks green and mergeable), not main. Its OpenSpec archive is a separate post-merge PR.
