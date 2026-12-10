## ADDED Requirements

### Requirement: Shared publication tags
Avisos of all four intents and eventos SHALL use one shared optional tag mechanism. Trim, lowercase, strip a leading number sign and replace inner whitespace with hyphens. Retain accents in the display label and fold accents in the matching key. An item SHALL accept at most five distinct tags of two to thirty letters, digits or hyphens. Reject invalid tags with Spanish voseo. The common field SHALL turn entries into removable chips and suggest existing public tags most used first in a short list. Include tags in existing publication text checks and moderation/report views.

#### Scenario: Enter equivalent labels
- **WHEN** an author enters `#Límites` and `limites`
- **THEN** one chip displays `límites` and matches both spellings

#### Scenario: Try an invalid tag
- **WHEN** the author sends an invalid or excessive tag
- **THEN** the publication is rejected with a Spanish error
