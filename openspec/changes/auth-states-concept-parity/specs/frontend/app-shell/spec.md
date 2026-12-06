## ADDED Requirements

### Requirement: Illustrated access composition
Sign-in and registration SHALL use the concept's benefit hero, cat illustration and outlined form card, responsive at 1440px and 390px. Password inputs SHALL offer labelled show/hide controls without submitting or changing their values. Registration SHALL show the current password requirements and truthful next-step guidance. Existing validation, messages, payloads, rate-limit feedback, account restrictions and safe return destinations SHALL remain intact. No unsupported social provider or fictional statistic SHALL be shown. Access routes SHALL retain their reduced header and no bottom bar or footer.

#### Scenario: Visitor reveals a password
- **WHEN** a visitor toggles password visibility on sign-in, registration or reset
- **THEN** the input switches between concealed and visible text, retains its value, announces its pressed state and does not submit

#### Scenario: Registration and return path
- **WHEN** a visitor registers from a subject-scoped contribution
- **THEN** the existing form validation and destination are preserved, and the requirements describe the actual password rules without adding a new mandatory wizard

### Requirement: Illustrated account recovery
Email verification and password recovery/reset SHALL present their actual state with an illustration, a sentence-case title and a real next step, without inventing email addresses, resend operations or countdowns. Existing API behavior, generic recovery acknowledgement, error messages and return links SHALL remain intact.

#### Scenario: Missing reset token
- **WHEN** a visitor opens reset without a token
- **THEN** the illustrated invalid-link state offers a new recovery request while retaining the safe return destination

### Requirement: Illustrated actionable states
Shared empty states SHALL use the concept's appropriate cat for search, resources, experiences, classifieds, submissions or generic emptiness, explain the absence and offer a real next step. Shared errors SHALL use the unplugged cat, preserve caller-supplied retry behavior and alert semantics, and offer an existing destination when no retry exists. Connection feedback SHALL be readable in normal document flow without obscuring content or claiming unsaved data was saved.

#### Scenario: Retry an unsuccessful read
- **WHEN** a visitor activates a shared error state's supplied retry action
- **THEN** the caller's retry executes without an unrelated navigation or automatic page reload

#### Scenario: Empty result without a supplied action
- **WHEN** an empty state has no context-specific action
- **THEN** it still offers a working next step to browse materias

### Requirement: Illustrated not-found wayfinding
The not-found page SHALL show the map cat, the concept's two-tone heading, a labelled working search to `/buscar` and suggested links to real destinations. The full shell, responsive layout and visible keyboard focus SHALL be preserved.

#### Scenario: Search from an unknown route
- **WHEN** a visitor submits a search on the 404 page
- **THEN** its query is passed to `/buscar` and Materias, Experiencias, Clasificados and Inicio remain directly reachable
