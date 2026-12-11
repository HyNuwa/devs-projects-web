## Context

The event creation path can publish immediately or open a prior-review case based on the account or event content. The same review infrastructure is still needed for existing events, event edits and other contributions.

## Goals / Non-Goals

**Goals:** Publish valid new events immediately and retain validation, authorization, publication points and post-publication reports.

**Non-Goals:** Migrate existing events, change editing or resubmission, or change any other contribution type.

## Decisions

- Always store a new event as published and credit its publication points in the existing creation transaction. Preserve the response shape without a review reason.
- Keep moderation handlers and publication statuses intact for existing cases and reports. Describe immediate publication in the creation form and community rules without making that promise in the edit form.

## Risks / Trade-offs

- New events previously flagged before publication can now appear before moderators see them. Reporting, preventive hiding, and removal remain available.
