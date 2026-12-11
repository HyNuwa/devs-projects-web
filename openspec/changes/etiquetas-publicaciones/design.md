## Context

Avisos and events have distinct visibility and publishing rules but need one tag mechanism.

## Goals / Non-Goals

Use the existing visibility and moderation decisions. Do not introduce taxonomies, ratings, payments or identity disclosure in tag suggestions.

## Decisions

Store one row per publication and folded key in a shared table. Exactly one owner is referenced; cascade deletion and per-owner uniqueness protect association integrity. Keep display text on each association, so a spelling from a hidden item cannot become public through a different item. Rank suggestions from currently public associations only. Keep the canonical folded tag key in the listing URL.

## Risks / Trade-offs

Autocomplete is computed from live public rows rather than cached counts so moderation and expiry take effect immediately.

## Migration Plan

Create only the tag association table and indexes. Rollback drops only this new table; existing publications need no backfill.
