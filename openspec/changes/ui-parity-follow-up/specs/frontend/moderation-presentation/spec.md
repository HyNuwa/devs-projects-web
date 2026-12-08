## ADDED Requirements

### Requirement: Moderation heading precedes filters and notices
Every moderation tab SHALL show its tab navigation first, followed immediately by the Moderación title and its introduction, then the faculty scope/filter and overdue-cases notice when applicable. Desktop and mobile SHALL use the same reading order without changing authorization or moderation behavior.

#### Scenario: Admin with overdue cases
- **WHEN** an admin opens any moderation tab with overdue cases
- **THEN** the title and introduction appear directly after the tabs, ahead of the faculty filter and overdue notice

#### Scenario: Moderator without assigned faculties
- **WHEN** a moderator without assigned faculties opens a moderation tab
- **THEN** the title and introduction precede the existing unassigned-faculties notice
