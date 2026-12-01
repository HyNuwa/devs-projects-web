## ADDED Requirements

### Requirement: Anfitrión
The system SHALL offer the rare `HOST` insignia («Anfitrión») to a signed author with at least one eligible evento with at least 20 current Me interesa marks, independent of verified backing. It SHALL count an evento temporarily hidden by moderation as defined by «Insignias follow current contributions», but not one awaiting revisión previa, retired or deleted. It SHALL follow existing badge evaluation, public display preference and retroactive evaluation rules.

#### Scenario: One qualifying evento
- **WHEN** a signed author has two eventos with 10 Me interesa each
- **THEN** they do not hold Anfitrión; when one reaches 20, the next evaluation grants it

#### Scenario: Threshold no longer met
- **WHEN** the author's only qualifying evento drops below 20 marks or is retired
- **THEN** the badge no longer counts at the next evaluation
