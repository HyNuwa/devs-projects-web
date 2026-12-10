# study-space/private-collections Specification

## Purpose

Let an authenticated owner privately organize real saved study materials while making collection membership loss explicit and reversible through ordinary editing.

## Requirements

### Requirement: Private named collections

An authenticated owner SHALL create, rename, delete and page through their own named collections and collection materials. Names SHALL be trimmed, nonempty and at most 100 characters. Reads SHALL be private/no-store, reject another owner selector and show only currently available public materials, real counts and actual update times. Public profiles and material responses SHALL NOT expose collections.

#### Scenario: Owner isolation and validation
- **WHEN** another account requests, renames, deletes or changes a collection
- **THEN** it receives not found and none of the owner's data changes
- **AND** anonymous requests are rejected and invalid names/owner overrides are rejected

### Requirement: Saved collection membership

Adding an available material SHALL atomically save it and add one distinct owner-scoped membership. Repeated adds SHALL NOT duplicate rows. Removing membership or deleting a collection SHALL preserve Guardados and the original material. Unavailable materials SHALL NOT be added.

#### Scenario: Add an unsaved material and remove its collection
- **WHEN** the owner adds a public unsaved material to a collection
- **THEN** it appears in Guardados and that collection with actual counts
- **WHEN** the owner removes membership or deletes the collection
- **THEN** the bookmark and public material remain

### Requirement: Explicit collected-unsave confirmation

Removing a material from Guardados SHALL remove its memberships from all of that owner's collections. When memberships exist, the UI SHALL first warn with their actual number and offer cancel/confirm. The server SHALL reject missing or stale count confirmation without changing saved or membership data, using a fresh owner-only count. Ordinary uncollected unsave SHALL keep its existing behavior.

#### Scenario: Cancel, confirm and changed membership count
- **WHEN** an owner attempts to unsave a material in two collections
- **THEN** the UI says “También se quita de 2 colecciones” before confirmation and cancel preserves all data
- **WHEN** another collection is added before confirmation
- **THEN** the old confirmation does not remove any data and the UI offers the updated count
- **WHEN** the owner confirms the current count
- **THEN** the bookmark and its memberships disappear only for that owner, with affected update times refreshed

### Requirement: Responsive honest collection controls

Mochila SHALL show folder cards, real available-resource counts and updated dates, create/edit/delete controls and working material search/add/remove. It SHALL distinguish loading, illustrated empty and error/retry states. Controls SHALL have visible focus and at least 44px targets, with dialogs usable by keyboard and at 390x844 and 1440x900.

#### Scenario: Collection editing and unavailable reads
- **WHEN** an owner creates, renames, edits membership and confirms collection deletion
- **THEN** the list reflects successful server results and dialog dismissal restores focus
- **WHEN** reading or writing fails
- **THEN** the UI offers an honest retry/error rather than invented zeroes or an optimistic deletion

### Requirement: Reversible owner-consistent storage

The additive migration SHALL support up/down/up on disposable PostgreSQL 18 without modifying prior content. Owner-consistent foreign keys SHALL reject cross-owner membership; physical account/material deletions and collection/bookmark deletions SHALL clean dependent rows without deleting unrelated bookmarks or content.

#### Scenario: Storage roundtrip and cascades
- **WHEN** the migration is applied, rolled back and reapplied
- **THEN** constraints and cascade behavior work and preexisting content snapshots are unchanged

### Requirement: Truthful membership in the material picker

The owner-only candidate read SHALL reuse public material search and annotate every returned material with its membership in the selected collection, including members outside the editor's current page. The picker SHALL display existing members as disabled “Agregada” controls with readable contrast and SHALL refresh membership after adding or removing. Being saved or belonging to another collection SHALL NOT imply membership in this collection. The new UI copy SHALL use the app's voseo, including “Solo vos podés ver tus colecciones”.

#### Scenario: Paged existing members and changes
- **WHEN** a search result already belongs to the selected collection, even on another editor page
- **THEN** it is shown as Agregada and cannot be added again from that control
- **WHEN** a material is added or removed successfully
- **THEN** the picker refreshes its server-owned flag and preserves a usable focus target
- **AND** another account cannot read the collection's candidate flags and public search responses do not gain private membership fields
