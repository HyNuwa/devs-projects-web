# study-space/derived-news Specification

## Purpose

Complete the owner's private Mochila with truthful subject news and contribution impact without creating public activity or global notifications.

## Requirements

### Requirement: Private derived subject feed

The system SHALL provide authenticated, bounded, paginated news from the current user's followed subjects, containing only currently public undeleted materials and public course reviews/exam experiences newer than each subject's last visit. It SHALL use an existing first-public timestamp if available, otherwise the explicitly approved createdAt fallback, never moderation transition time. Reads SHALL NOT mark a subject visited and SHALL NOT expose author/voter identities or private follow state on public profiles.

#### Scenario: Mixed visible news and old restored content

- **WHEN** followed subjects have recent public materials, anonymous experiences, pending/hidden/deleted items, old restored items and items in unfollowed subjects
- **THEN** only current public recent items from followed subjects appear with their actual subject and stable newest-first pagination
- **AND** old restored items do not become new merely because moderation changed

#### Scenario: Owner isolation and unchanged visits

- **WHEN** a visitor is signed out or supplies another owner ID
- **THEN** access is rejected without exposing or changing private state
- **AND** authenticated feed reads leave subject visit timestamps and public responses unchanged

### Requirement: Net contribution impact on Mochila visit

The system SHALL snapshot the actual helpfulness total of the user's own materials when the user visits Mochila. It SHALL show an impact line only for a positive first total or positive net increase since the previous visit, using “más” only for an increase. Equal or lower totals SHALL produce no line. No voter identity SHALL be returned. Concurrent visits SHALL serialize each user's baseline updates; an empty or failed response SHALL NOT be invented as zero.

#### Scenario: First, equal, increased and decreased totals

- **WHEN** an owned material's total is2 on the first visit,2 again,4 next, then1
- **THEN** the visits show2 without “más”, no line,2 more, and no line respectively
- **AND** the final snapshot is1 so a subsequent total2 reports1 more

#### Scenario: Independent owners and current visibility

- **WHEN** another owner visits or an owned material is pending, removed, deleted or temporarily hidden
- **THEN** no private baseline or unavailable content is exposed to another account
- **AND** only available public owned materials produce impact lines

#### Scenario: Empty first visit before a later contribution
- **WHEN** the owner first visits Mochila without contributions, then adds a material that receives one helpful mark before a later visit
- **THEN** that later visit reports one more person rather than treating the new material as the owner's first Mochila visit
- **AND** the visit reference remains private even when there were no material counters to write initially

### Requirement: Responsive accessible private study UI

The touched Mochila sections SHALL reuse shared tokens, headings, controls, chips and cat empty illustration; keep voseo, visible focus, at least44px touched controls and readable contrasting text at1440x900 and390x844. No academic plan selectors, tutor ratings, exact points or global bell/notification-page changes SHALL be added.

#### Scenario: News, impact and empty/error views

- **WHEN** Mochila is viewed on desktop/mobile with real data, no new activity, request failures or no session
- **THEN** sections remain usable without horizontal page overflow, preserve actual status and use contextual actions instead of fictional activity
