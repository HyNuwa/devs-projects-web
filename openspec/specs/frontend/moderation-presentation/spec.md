# frontend/moderation-presentation Specification

## Purpose
TBD - created by archiving change moderation-concept-parity. Update Purpose after archive.

## Requirements

### Requirement: Concept-aligned moderation presentation
The staff-only moderation screens SHALL reuse shared contrast-safe tokens and controls, retain all approved tabs and routes, and preserve authorization, faculty scope, anonymity and the immutable audit trail.

#### Scenario: Case content types and overdue content
- **WHEN** staff opens Casos
- **THEN** different content types have distinct pastel icons, hidden counts have a red outline, destructive actions use the shared danger red, and an overdue case shows only «Vencido», never a remaining countdown

#### Scenario: Anonymous review preview
- **WHEN** staff opens an anonymous review
- **THEN** its returned metadata is presented as data tiles, its content remains readable, and «Autor oculto» requires a recorded reason before revelation

#### Scenario: Account and appeal presentation
- **WHEN** staff opens Usuarios or Apelaciones
- **THEN** accounts have username-derived avatars, selected filters are blue rather than navy, textareas use white shared-style fields, and appeals use list/detail columns on desktop that stack without viewport overflow at 390 pixels

#### Scenario: Readable history and supported filters
- **WHEN** staff opens Historial
- **THEN** known action and system reason codes appear as human Spanish labels with colored action chips, date/action filters query the server and persist during pagination, and the author-revelation shortcut appears only for admins

#### Scenario: Unsupported concept controls
- **WHEN** the history API has no free-text or user lookup endpoint
- **THEN** the UI does not offer a nonfunctional search or «Quién» picker and does not misrepresent page-local filtering as complete history filtering

#### Scenario: Accessible narrow viewport
- **WHEN** any changed screen is viewed at 390×844
- **THEN** interactive targets remain at least 44 pixels, visible focus remains available, and wide history data scrolls inside its labeled region rather than widening the page

### Requirement: Moderation heading precedes filters and notices
Every moderation tab SHALL show its tab navigation first, followed immediately by the Moderación title and its introduction, then the faculty scope/filter and overdue-cases notice when applicable. Desktop and mobile SHALL use the same reading order without changing authorization or moderation behavior.

#### Scenario: Admin with overdue cases
- **WHEN** an admin opens any moderation tab with overdue cases
- **THEN** the title and introduction appear directly after the tabs, ahead of the faculty filter and overdue notice

#### Scenario: Moderator without assigned faculties
- **WHEN** a moderator without assigned faculties opens a moderation tab
- **THEN** the title and introduction precede the existing unassigned-faculties notice
