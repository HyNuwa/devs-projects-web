# frontend/header-news Specification

## Purpose

Give signed-in students a header preview and full page for real publications from their followed subjects without creating public activity or unread notifications.

## Requirements

### Requirement: Private header news preview
The signed-in site header SHALL expose a 44px backpack button labelled Novedades. Visitors SHALL NOT see the control or trigger a private news read. The control SHALL open a labelled responsive panel with at most three real derived subject publications and a link to `/mi-espacio/novedades`. A positive API total MAY appear as a badge, labelled as publications rather than unread notices; unavailable and zero totals SHALL NOT produce a badge.

#### Scenario: Open and dismiss the panel
- **WHEN** a signed-in student opens Novedades
- **THEN** the panel refreshes the private preview, traps focus, supports Escape/outside dismissal and restores focus to its trigger
- **AND** its full-page link closes the panel

#### Scenario: A private read fails
- **WHEN** the preview cannot be fetched
- **THEN** no fabricated count or stale success is shown and the shared ErrorState offers a default-size outline retry

### Requirement: Full subject news page
The private noindex route `/mi-espacio/novedades` SHALL show a Novedades title, a return to Mochila, a clear explanation of the subject-visit baseline, and the existing API's current public subject news in server order. It SHALL request twelve records per page with bounded previous/next controls and an honest total. Materials SHALL link to `/buscar?archivo=<id>`, course reviews to `/resenas/<id>` and exam experiences to `/finales/<id>`.

#### Scenario: More publications exist
- **WHEN** the API returns more than one page
- **THEN** the student can navigate pages, with the active page's loading state and corresponding page/total information

#### Scenario: No new publications exist
- **WHEN** the API returns zero publications
- **THEN** an illustrated empty state explains how following and visiting subjects affects the feed and offers an existing useful destination

### Requirement: Preserve real data and privacy
Both surfaces SHALL mount reads only for an authenticated account, discard obsolete responses on unmount/account switch and reset on account changes. Header route changes, panel opening and the existing followed-subject change event SHALL refresh its read. Reading news SHALL NOT call visit/snapshot or other write endpoints. The UI SHALL NOT invent unread/read state, notifications, counters, people, points, awards, email preferences, academic plans or unsupported actions.

#### Scenario: Account changes during a pending request
- **WHEN** the active account changes before an old news request finishes
- **THEN** the old account's data SHALL NOT appear in the new account's header or page

### Requirement: Responsive existing design system
The surfaces SHALL follow the Novedades canvas using semantic tokens, voseo, shared illustrated loading/error/empty states, visible focus, readable wrapping and at least 44px controls. At 1440×900 and 390×844 the header and page SHALL NOT overflow horizontally, and the panel SHALL remain scrollable and dismissible.

#### Scenario: Compact viewport
- **WHEN** a signed-in student uses a 390px-wide viewport
- **THEN** all existing header actions and the news control remain reachable, and the panel becomes a bottom sheet
