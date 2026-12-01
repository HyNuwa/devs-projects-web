# organizers Specification

## Purpose
Define verification, publishing membership, withdrawal and following for event organizers.

## Requirements

### Requirement: Verification of an agrupación
A signed-in active account SHALL be able to submit an agrupación's name, facultad and official contact (institutional email or institutional social profile) for verification. The requester SHALL be the responsible account and SHALL be able to see the request status and decision reason. The contact SHALL be available only to the requester and staff authorized to decide verification. Pending, rejected and revoked agrupaciones SHALL NOT be offered as verified organizers.

#### Scenario: Request is pending
- **WHEN** a responsible account sends a complete request
- **THEN** it is pending, and the account cannot yet publish an evento for the agrupación

#### Scenario: Staff decides verification
- **WHEN** an ADMIN or SUPERADMIN approves or rejects a pending request with a reason
- **THEN** the requester can see the outcome and only approval enables publication for the agrupación

#### Scenario: A moderator tries to verify an agrupación
- **WHEN** a MODERATOR attempts to approve an agrupación even in their own facultad
- **THEN** the action is refused

### Requirement: Publishing membership
The responsible account SHALL be able to add or remove publishing members of their verified agrupación by username. A MODERATOR SHALL be able to remove a publishing member only within their alcance de moderación; ADMIN and SUPERADMIN MAY remove members across facultades. The responsible account's responsibility SHALL NOT be transferred or removed through member controls. Membership SHALL confer only the ability to publish on behalf of that agrupación, not access to edit other authors' eventos.

#### Scenario: Member is removed
- **WHEN** the responsible account or authorized moderator removes a publishing member
- **THEN** the removed member cannot publish another evento on behalf of the agrupación, but their existing eventos keep their backing while the agrupación is verified

#### Scenario: Moderator outside the scope
- **WHEN** a MODERATOR attempts to remove a member from an agrupación of another facultad
- **THEN** the removal is refused and membership is unchanged

### Requirement: Withdrawal of verification
An ADMIN or SUPERADMIN SHALL be able to withdraw verification with a reason. Withdrawal SHALL stop new publishing on behalf of that agrupación and remove the verified backing from existing eventos immediately. It SHALL NOT retire those eventos or modify their signed author or status.

#### Scenario: An existing public evento loses its backing
- **WHEN** the verification of its agrupación is withdrawn
- **THEN** the public evento still exists and is shown with the community attribution, without a verified label or a follow control for that agrupación

### Requirement: Following an organizador
A signed-in account SHALL be able to idempotently follow or unfollow a verified organizador from its public evento's ficha. This SHALL NOT mark, save or notify about an evento. The ficha SHALL show the organizer name, its public event count for the current year, follower count and the viewer's follow state, but SHALL NOT list followers.

#### Scenario: Signed-out follow
- **WHEN** a signed-out visitor activates the follow control
- **THEN** they are asked to sign in and return to the ficha without following automatically

#### Scenario: Follow twice then unfollow
- **WHEN** an account follows the same verified organizador twice and then unfollows it
- **THEN** it is counted at most once, then no longer follows the organizer

#### Scenario: Following does not mark
- **WHEN** an account follows the organizador of an evento it had not marked
- **THEN** the evento's Me interesa count and the account's mark are unchanged
