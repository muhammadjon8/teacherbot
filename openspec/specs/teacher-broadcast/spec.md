## ADDED Requirements

### Requirement: Admin guard on broadcast command
The system SHALL restrict the `/broadcast` command to the single Telegram user identified by the `TEACHER_ADMIN_ID` environment variable. Any other user who sends `/broadcast` SHALL receive no response or an "Unauthorized" reply.

#### Scenario: Non-admin user sends /broadcast
- **WHEN** a Telegram user whose ID does not match `TEACHER_ADMIN_ID` sends `/broadcast`
- **THEN** the bot SHALL NOT enter the broadcast wizard and SHALL reply with an "Unauthorized" message or silently ignore the command

### Requirement: Multi-step broadcast wizard
The system SHALL implement a Telegraf WizardScene with the following steps for the teacher to compose and send broadcasts.

#### Scenario: Teacher initiates broadcast
- **WHEN** the authorized teacher sends `/broadcast`
- **THEN** the bot enters the WizardScene and asks: "Send the homework/reminder. You can send text, a photo, a PDF/document, or a voice message/audio."

#### Scenario: Teacher sends text content
- **WHEN** the teacher sends a plain text message in the wizard
- **THEN** the bot stores `type: 'text'` and `textContent` in scene state and asks for confirmation showing student count

#### Scenario: Teacher sends a photo
- **WHEN** the teacher sends a photo (with optional caption) in the wizard
- **THEN** the bot stores `type: 'photo'`, `fileId` (largest photo size), and optional `textContent` caption in scene state, then asks for confirmation

#### Scenario: Teacher sends a document (PDF)
- **WHEN** the teacher sends a document in the wizard
- **THEN** the bot stores `type: 'document'`, `fileId`, and optional `textContent` caption, then asks for confirmation

#### Scenario: Teacher sends audio/voice
- **WHEN** the teacher sends an audio or voice message in the wizard
- **THEN** the bot stores `type: 'audio'`, `fileId`, and optional caption, then asks for confirmation

### Requirement: Broadcast confirmation and execution
The system SHALL ask the teacher to confirm before sending. On confirmation, it SHALL iterate all registered students and deliver the content.

#### Scenario: Teacher confirms broadcast
- **WHEN** the teacher replies "Yes" (case-insensitive) to the confirmation prompt
- **THEN** the bot sends the appropriate Telegram message type to every registered student with a "✅ Mark as Read" inline keyboard button whose `callback_data` is `read_<broadcastId>`
- **THEN** the bot creates a `Broadcast` document with `type`, `textContent`, `fileId`, `sentAt`, `totalSentCount` (successful deliveries), and `acknowledgedCount: 0`

#### Scenario: Teacher cancels broadcast
- **WHEN** the teacher replies "No" (case-insensitive) to the confirmation prompt
- **THEN** the bot exits the wizard and replies "Broadcast cancelled."

### Requirement: Graceful handling of blocked students
The system SHALL catch 403 Forbidden errors per student during the broadcast loop without aborting the entire batch.

#### Scenario: Student has blocked the bot
- **WHEN** the bot attempts to send a message to a student who has blocked the bot
- **THEN** the bot catches the 403 error, logs it, and continues to the next student without incrementing `totalSentCount` for that student
