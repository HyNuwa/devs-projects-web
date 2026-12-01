## ADDED Requirements

### Requirement: Event publication movements
A signed author's evento SHALL earn that author 5 `EVENT_PUBLISHED` points on publication, at most four such awards per Jujuy calendar month. The award SHALL NOT depend on verified backing.

#### Scenario: Fifth published evento in a month
- **WHEN** an author publishes a fifth evento in the same Jujuy calendar month
- **THEN** it publishes without earning another 5 publication points

### Requirement: Event popularity movements
An eligible evento SHALL earn its author 5 `EVENT_POPULAR` points once when it reaches 20 concurrent Me interesa marks. This SHALL NOT depend on verified backing. An unmark SHALL NOT reverse the award.

#### Scenario: Concurrent popularity threshold
- **WHEN** valid distinct accounts mark a public evento concurrently across its 20th Me interesa
- **THEN** the author earns exactly one 5-point popularity movement and mark identities are not exposed

#### Scenario: Unmark and mark again
- **WHEN** a previously awarded public evento drops to 19 marks and reaches 20 again
- **THEN** its author retains exactly one active popularity award

### Requirement: Event points follow moderation
Event movements SHALL follow the shared idempotency, sanctions and retirement rules. Ocultamiento preventivo SHALL keep existing movements but SHALL NOT grant new ones. A normal event edit or a verification change SHALL NOT itself cause an award or reversal.

#### Scenario: Publication and popularity points follow the evento
- **WHEN** an evento with both awards is retired or deleted
- **THEN** both are reversed; if a retiro is restored, eligible awards are reinstated without duplicates
