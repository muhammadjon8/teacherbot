## MODIFIED Requirements

### Requirement: Admin guard on broadcast command
The system SHALL restrict the broadcast functionality to authenticated Teachers instead of a single admin ID.

#### Scenario: Teacher initiates broadcast via menu
- **WHEN** a user whose `telegramId` is in the `Teacher` collection clicks "📢 Broadcast" or sends `/broadcast`
- **THEN** the bot SHALL allow them to enter the broadcast flow

#### Scenario: Non-teacher user sends /broadcast
- **WHEN** a Telegram user whose ID does not exist in the `Teacher` collection sends `/broadcast`
- **THEN** the bot SHALL NOT enter the broadcast wizard and SHALL reply with an "Unauthorized" message or silently ignore the command

### Requirement: Multi-step broadcast wizard
The system SHALL implement a Telegraf WizardScene with the following steps for the teacher to select a group, compose, and send broadcasts.

#### Scenario: Teacher initiates broadcast
- **WHEN** the authorized teacher selects "📢 Broadcast"
- **THEN** the bot enters the WizardScene and asks the teacher to select a target `Group` via Inline Keyboard from their owned groups.

#### Scenario: Teacher selects group
- **WHEN** the teacher selects a group
- **THEN** the bot stores the integer or string representation of the group selection in scene state and asks: "Send the homework/reminder. You can send text, a photo, a PDF/document, or a voice message/audio."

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
The system SHALL ask the teacher to confirm before sending. On confirmation, it SHALL query `GroupMembership` for 'approved' status and deliver the content strictly to those students.

#### Scenario: Teacher confirms broadcast
- **WHEN** the teacher replies "Yes" (case-insensitive) to the confirmation prompt
- **THEN** the bot sends the appropriate Telegram message type to every student who has an `approved` status for that `groupId` with a "✅ Mark as Read" inline keyboard button whose `callback_data` is `read_<broadcastId>`
- **THEN** the bot creates a `Broadcast` document with `teacherId`, `groupId`, `type`, `textContent`, `fileId`, `sentAt`, `totalSentCount` (successful deliveries), and `acknowledgedCount: 0`.

#### Scenario: Teacher cancels broadcast
- **WHEN** the teacher replies "No" (case-insensitive) to the confirmation prompt
- **THEN** the bot exits the wizard and replies "Broadcast cancelled."
