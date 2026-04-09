## ADDED Requirements

### Requirement: Admin pre-defined teachers
The system SHALL use a `Teacher` collection populated by an external admin process (or manually) that ties a Telegram ID to a Teacher's profile.

#### Scenario: Verify Teacher exists
- **WHEN** a user initiates the bot
- **THEN** the system must be able to check their `telegramId` against the `Teacher` collection to verify their role

### Requirement: Role-based routing upon /start
The system SHALL route users to different interfaces based on their role determined during the `/start` command.

#### Scenario: Teacher sends /start
- **WHEN** a user whose `telegramId` exists in the `Teacher` collection sends `/start`
- **THEN** the bot SHALL display the **Teacher Main Menu** with options: "📁 My Groups", "➕ Create Group", "📢 Broadcast", "👥 Manage Roster".

#### Scenario: Student sends /start
- **WHEN** a user whose `telegramId` DOES NOT exist in the `Teacher` collection sends `/start`
- **THEN** the bot SHALL route them to the Student Onboarding flow or Student Main Menu (if already registered).
