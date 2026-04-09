## MODIFIED Requirements

### Requirement: Student registration on /start
The system SHALL register a new student and prompt them to select a teacher and group when they send `/start`.

#### Scenario: New student sends /start and shares contact
- **WHEN** a new Telegram user sends `/start`
- **THEN** the bot replies with a welcome message and a Reply Keyboard requesting the user's contact

#### Scenario: Student shares contact after /start
- **WHEN** the bot receives a `contact` message from the user after the `/start` flow
- **THEN** the bot saves a `Student` document with `telegramId`, `phoneNumber`, `firstName`, `lastName`
- **THEN** the bot SHALL display a list of available Teachers using an Inline Keyboard.

#### Scenario: Student selects Teacher and Group
- **WHEN** the student selects a teacher from the Inline Keyboard
- **THEN** the bot SHALL display that teacher's available groups
- **WHEN** the student selects a group
- **THEN** the system SHALL create a `GroupMembership` with status `pending` and tell the student to wait for approval

#### Scenario: Already registered student sends /start
- **WHEN** a Telegram user whose `telegramId` already exists in the `students` collection sends `/start`
- **THEN** the bot SHALL still reply with a welcome message (idempotent) and present them with any pending group join tasks or their main student menu if they are already in a group
