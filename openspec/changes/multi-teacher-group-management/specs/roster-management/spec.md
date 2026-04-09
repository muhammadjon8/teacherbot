## ADDED Requirements

### Requirement: Teacher can manage roster
The system SHALL allow a teacher to view approved students in a given group and systematically remove them.

#### Scenario: Teacher selects Manage Roster
- **WHEN** a Teacher selects "👥 Manage Roster" from the Main Menu
- **THEN** the bot SHALL prompt the Teacher to pick a group from their existing groups

#### Scenario: Teacher views roster and selects student
- **WHEN** the Teacher picks a group
- **THEN** the bot SHALL list all students with `approved` status in that group via an Inline Keyboard
- **WHEN** the Teacher clicks a student's name
- **THEN** the bot SHALL display a confirmation prompt: "Are you sure you want to remove [Student Name] from [Group Name]?"

#### Scenario: Teacher confirms removal
- **WHEN** the Teacher confirms the removal
- **THEN** the bot SHALL change the `GroupMembership` status to `removed` and optionally notify the student.
