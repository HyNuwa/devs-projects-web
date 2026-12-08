## ADDED Requirements

### Requirement: Preview context joins only present metadata
Material preview subtitles SHALL join present subject, file format, cycle and professor values with a single ` · ` separator. Missing or blank optional values SHALL NOT produce leading, trailing or doubled separators, including before material details load or when loading fails. The existing cycle fallback SHALL remain.

#### Scenario: Subject absent from preview
- **WHEN** a material preview has no subject context and no cycle
- **THEN** its subtitle reads `PDF · Ciclo no informado`, without an initial separator

#### Scenario: Complete preview context
- **WHEN** subject, format, cycle and professor are available
- **THEN** the subtitle retains those values in the same order with exactly one separator between each
