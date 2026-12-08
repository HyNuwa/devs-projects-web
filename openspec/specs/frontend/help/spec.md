# frontend/help Specification

## Purpose
Help students understand community rules, reputation and existing product behavior through accessible public help pages aligned with the owner's concept.

## Requirements

### Requirement: Public concept-aligned help
The system SHALL expose `/normas`, `/puntos` and `/ayuda/preguntas-frecuentes` without sign-in, with shared breadcrumbs, two-tone titles, responsive cat illustrations and related help destinations. All interactive targets SHALL be at least 44px with visible keyboard focus. No Términos page SHALL be introduced.

#### Scenario: Rules at desktop and mobile widths
- **WHEN** a visitor opens `/normas` at 1440px or 390px
- **THEN** the complete existing rules remain present, alongside a section index, checklist cat, lime principles summary and differentiated Sí/No panels, without horizontal overflow

#### Scenario: Points explain current rules
- **WHEN** a visitor opens `/puntos`
- **THEN** illustrated earning rows and all ten level cards show current thresholds and actual unlocks, explain retention by highest attained level, and link to progress and profile configuration

### Requirement: Accurate searchable frequently asked questions
FAQ SHALL group real product questions in keyboard-operable disclosures and filter questions and answers ignoring case and accents. Answers SHALL preserve anonymity, explain immediate publication without academic endorsement, and describe only implemented capabilities. It SHALL NOT introduce a forum, tutor ratings, interested-person identities, paid tiers or social sign-in. Related links SHALL NOT point to unsupported legal or contact destinations.

#### Scenario: Find and expand an answer
- **WHEN** a visitor searches `anonima` or `ANÓNIMA`
- **THEN** matching questions or answers remain available in expandable disclosures, with an announced result count

#### Scenario: No matching answer
- **WHEN** no question or answer matches a search
- **THEN** the page explains that no results were found and provides a 44px reset action that restores the complete list

#### Scenario: Publication and interest privacy
- **WHEN** a visitor reads the material and event answers
- **THEN** publication is not described as academically approved and no identity of a person marking Me interesa is disclosed
