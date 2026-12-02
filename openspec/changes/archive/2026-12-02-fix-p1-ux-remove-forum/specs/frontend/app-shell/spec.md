## ADDED Requirements

### Requirement: Discontinued forum is removed
The application SHALL NOT provide forum pages, links, demo categories, threads, counters, or a replacement Lemmy integration. Events, Classifieds, Experiences and academic-resource comments SHALL remain available.

#### Scenario: Old forum URL
- **WHEN** a visitor requests `/foro` or a former category/thread URL
- **THEN** the application returns its standard not-found response, with no forum demo or replacement service

#### Scenario: Product surfaces
- **WHEN** a visitor browses the application
- **THEN** there are no forum calls to action or fake forum activity, and the supported community features are unchanged
