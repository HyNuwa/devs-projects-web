# study-space/recent-study Specification

## Purpose

Let the owner privately resume recently opened materials while retaining only a small, bounded and deletable study history.

## Requirements

### Requirement: Session-owned material-open history

Only an authenticated account SHALL record or read its own material-open history. Successful opens in the material preview and full material page SHALL be eligible; anonymous visitors, closed dialogs, list/prefetch reads and failed material reads SHALL NOT record activity. Public profiles and public material responses SHALL NOT expose this history.

#### Scenario: Owner and another visitor

- **WHEN** a signed-in owner opens an available material
- **THEN** it appears only in that owner's private history
- **AND** another account receives its own list, anonymous history requests are rejected and selecting another owner is not accepted

#### Scenario: Public reading stays independent

- **WHEN** an anonymous visitor reads a material or a background history write fails
- **THEN** existing public reading and viewer actions remain available without an automatic login redirect
- **AND** no anonymous history is written
- **AND** unavailable public metadata does not fabricate zero helpfulness or leave ratings permanently loading

### Requirement: Bounded distinct retention

The system SHALL keep only the 20 most recently opened distinct materials per account, physically deleting older rows. Reopening a material SHALL advance its position without duplicating it. The private continuation read SHALL return the latest three currently public, undeleted materials in deterministic newest-first order.

#### Scenario: More than twenty distinct opens

- **WHEN** an account opens more than twenty distinct available materials, including concurrent requests
- **THEN** only the newest twenty distinct rows remain and the private read returns the latest three
- **WHEN** the account reopens an older retained material
- **THEN** that material moves to the front without increasing the retained row count

### Requirement: Activity cleanup

Removing or deleting a material SHALL delete its history rows for all owners; deleting an account SHALL delete that account's rows. A restoration SHALL NOT resurrect the removed activity. A concurrent open and removal SHALL NOT leave a history row for the removed material.

#### Scenario: Removed material becomes public again

- **WHEN** a recorded material is removed or soft-deleted and then restored
- **THEN** its old history does not return for any owner

#### Scenario: Account deletion

- **WHEN** an account with history is deleted
- **THEN** none of its history rows remain and another account's unrelated history is preserved

### Requirement: Honest responsive continuation

Mochila SHALL show “Continuar estudiando” with up to three real material cards and a working “Continuar” action, preserving the shared card's existing default actions elsewhere. It SHALL display the actual opened time and distinguish loading, error/retry and illustrated empty states, with visible focus and interactive targets of at least 44px at desktop and mobile widths.

#### Scenario: Continue and return

- **WHEN** the owner selects Continuar on a recent material
- **THEN** the existing material preview opens and closing it refreshes the private history order while returning focus to a continuation action or its retry control

#### Scenario: Mobile continuation row

- **WHEN** the owner views three recent materials at 390px
- **THEN** the cards occupy one horizontal snap row with the next card partially visible, rather than three vertically stacked cards
- **AND** the scroll row is keyboard-focusable, has an accessible name and does not overflow the page

#### Scenario: Empty or failed history

- **WHEN** there are no available recent materials
- **THEN** the section shows an illustrated empty state
- **WHEN** reading history fails
- **THEN** it offers retry and does not present a fabricated empty list

### Requirement: Reversible isolated storage

The additive migration SHALL support rollback and reapplication on disposable PostgreSQL 18 without changing preexisting user or material content rows.

#### Scenario: Migration round trip

- **WHEN** storage is applied, rolled back and reapplied
- **THEN** its constraints, indexes and cleanup behavior work and preexisting content is preserved
