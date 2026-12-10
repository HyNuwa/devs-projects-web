# frontend/help Specification

## Purpose
Help students understand community rules, reputation and existing product behavior through accessible public help pages aligned with the owner's concept.

## Requirements

### Requirement: Public concept-aligned help
The system SHALL expose `/normas`, `/puntos`, `/ayuda/preguntas-frecuentes` and `/ayuda/terminos` without sign-in, with shared breadcrumbs, two-tone titles and related help destinations. Normas, Puntos and FAQ SHALL retain their responsive cat illustrations. All interactive targets SHALL be at least 44px with visible keyboard focus.

#### Scenario: Rules at desktop and mobile widths
- **WHEN** a visitor opens `/normas` at 1440px or 390px
- **THEN** the complete existing rules remain present, alongside a section index, checklist cat, lime principles summary and differentiated Sí/No panels, without horizontal overflow

#### Scenario: Points explain current rules
- **WHEN** a visitor opens `/puntos`
- **THEN** illustrated earning rows and all ten level cards show current thresholds and actual unlocks, explain retention by highest attained level, and link to progress and profile configuration

#### Scenario: Terms and privacy draft at desktop and mobile widths
- **WHEN** a signed-out visitor opens `/ayuda/terminos` at 1440px or 390px
- **THEN** the visitor sees Términos y privacidad, a visible draft notice requiring legal review, and a keyboard-operable index that links to the terms and privacy sections without horizontal overflow
- **AND** the copy is based on the repository, uses voseo where applicable, and does not promise unsupported export, deletion, retention or contact functionality or show a mock update date

### Requirement: Accurate searchable frequently asked questions
FAQ SHALL group real product questions in keyboard-operable disclosures and filter questions and answers ignoring case and accents. Answers SHALL preserve anonymity, explain immediate publication without academic endorsement, and describe only implemented capabilities. It SHALL NOT introduce a forum, tutor ratings, interested-person identities, paid tiers or social sign-in. Related links SHALL include Términos y privacidad and SHALL NOT point to unsupported contact or legal destinations.

#### Scenario: Find and expand an answer
- **WHEN** a visitor searches `anonima` or `ANÓNIMA`
- **THEN** matching questions or answers remain available in expandable disclosures, with an announced result count

#### Scenario: No matching answer
- **WHEN** no question or answer matches a search
- **THEN** the page explains that no results were found and provides a 44px reset action that restores the complete list

#### Scenario: Publication and interest privacy
- **WHEN** a visitor reads the material and event answers
- **THEN** publication is not described as academically approved and no identity of a person marking Me interesa is disclosed

#### Scenario: Related privacy information
- **WHEN** a visitor activates Términos y privacidad from related help in FAQ
- **THEN** the browser opens `/ayuda/terminos`
