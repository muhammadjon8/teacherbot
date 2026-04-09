## ADDED Requirements

### Requirement: Student requests to join group
The system SHALL allow a student to request to join a specific group managed by a specific teacher, creating a `pending` membership.

#### Scenario: Student selects a group
- **WHEN** a student navigates the onboarding/join flow and selects a Group
- **THEN** the bot SHALL create a `GroupMembership` document linking the student and group with status `pending`
- **THEN** the bot SHALL notify the student that their request is pending approval

### Requirement: Teacher notified of join request
The system SHALL notify a teacher immediately when a student requests to join their group.

#### Scenario: Pending request notification
- **WHEN** a `GroupMembership` is created with status `pending`
- **THEN** the bot SHALL send a message to the Teacher's Telegram ID: "New join request: [Student Name] wants to join [Group Name]." with an Inline Keyboard containing `[ ✅ Accept ]` and `[ ❌ Reject ]`.

### Requirement: Teacher resolves join request
The system SHALL update the `GroupMembership` status based on the teacher's inline keyboard selection.

#### Scenario: Teacher accepts student
- **WHEN** the Teacher clicks `[ ✅ Accept ]`
- **THEN** the bot SHALL update the `GroupMembership` status to `approved`, edit the notification message entirely to show "Accepted [Student Name]", and notify the student.

#### Scenario: Teacher rejects student
- **WHEN** the Teacher clicks `[ ❌ Reject ]`
- **THEN** the bot SHALL update the `GroupMembership` status to `rejected`, edit the notification message entirely to show "Rejected [Student Name]", and notify the student.
