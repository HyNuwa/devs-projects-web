## Context

PR1 introduced private saved reads, PR2 followed subjects and PR3 bounded history. SavedMaterial already has a unique owner/material pair and cascading user/material relations. Both existing unsave controls are Mochila and the material-preview dialog; the full reader has no bookmark action.

## Goals / Non-Goals

Goals: private CRUD and membership, actual counts/timestamps, auto-save on add, truthful confirmation before membership loss, reversible storage, mobile parity and focus safety.
Non-goals: public/shared collections, reordering, duplicate-name restrictions, notifications, academic plans and saved tutors/classifieds.

## Decisions

- Collection and membership have composite owner foreign keys. Membership also references the existing saved owner/material key, so an unsave cannot leave orphan membership. Deleting a collection deletes only its membership rows.
- All collection writes and saved writes serialize by owner with the same transaction advisory-lock helper. This keeps auto-save, membership, timestamps and confirmation counts atomic without a new global state system. Reads are bounded and filter existing public material visibility.
- The existing saved endpoint rejects an unconfirmed collected unsave with `COLLECTION_CONFIRMATION_REQUIRED` and the owner's actual collection count. The optional `confirmedCollectionCount` must match the count under the lock; a changed count causes a fresh warning, never silent extra deletion. No user identities or other owners' collection names/counts are exposed.
- Mutation timestamps are written in the same transaction, including affected collections on unsave. No trigger is needed to update them; FK cascades remain the storage invariant.
- Folder cards follow the concept. A Radix dialog owns focus trapping and Escape; search reuses existing public discovery and does not record reading history. Adding a search result can save it even if it was never bookmarked.

## Risks / Trade-offs

Picker membership is a private projection: `/me/collections/:id/candidates` reuses the existing material-search service, then batches a membership lookup for that result page, constrained by both session owner and collection. It does not infer membership from bookmarks or from the editor's paginated material rows, and never modifies the public material projection. Added/removed membership invalidates the local private reads. Existing members have disabled, full-contrast Agregada controls; successful adds focus the collection contents instead of leaving focus on a now-disabled action. UI copy follows the owner's confirmed voseo convention.

- New persistence and private access need disposable PostgreSQL roundtrip/owner/cascade tests. Owner serialization intentionally trades same-owner write concurrency for predictable lifecycle behavior.
- Search uses the existing public search API; missing/unavailable metadata is not treated as a real empty list.
- One coherent collections PR includes backend, confirmation surfaces and tests because splitting these would expose silent membership loss. Report authored size and recommend size:exception if this cannot fit the review budget.

## Confirmed product decision

“Confirmado, con dos detalles: (1) agregar un material a una colección lo guarda automáticamente si no estaba en Guardados; (2) al quitarlo de Guardados, si está en alguna colección, avisá en la UI antes de confirmar (por ejemplo 'También se quita de 2 colecciones'). Eliminar una colección no toca Guardados ni el material, como proponés.”
