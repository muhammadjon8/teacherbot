## ADDED Requirements

### Requirement: Student registration on /start
The system SHALL register a new student in MongoDB when they send `/start` and share their contact. If the student's `telegramId` already exists, the system SHALL skip duplicate insertion and reply with a success message.

#### Scenario: New student sends /start and shares contact
- **WHEN** a new Telegram user sends `/start`
- **THEN** the bot replies with a welcome message and a Reply Keyboard requesting the user's contact

#### Scenario: Student shares contact after /start
- **WHEN** the bot receives a `contact` message from the user after the `/start` flow
- **THEN** the bot saves a `Student` document with `telegramId`, `phoneNumber`, `firstName`, `lastName`, and `joinedAt`
- **THEN** the bot replies "You are now registered to receive updates and homework." and removes the Reply Keyboard

#### Scenario: Already registered student sends /start
- **WHEN** a Telegram user whose `telegramId` already exists in the `students` collection sends `/start`
- **THEN** the bot SHALL still reply with a welcome message (idempotent) without creating a duplicate document
