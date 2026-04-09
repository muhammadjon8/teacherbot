## ADDED Requirements

### Requirement: Teacher can create groups
The system SHALL allow an authenticated Teacher to create a new Group linked to their `Teacher` profile.

#### Scenario: Teacher clicks Create Group
- **WHEN** a Teacher selects "➕ Create Group" from the Main Menu
- **THEN** the bot SHALL prompt the Teacher to enter a group name
- **WHEN** the Teacher replies with a name
- **THEN** the bot SHALL create a new `Group` document with `teacherId` set to the Teacher's `_id` and reply with a success message
