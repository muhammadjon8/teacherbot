## ADDED Requirements

### Requirement: Student acknowledges a broadcast
The system SHALL allow a student to mark a broadcast as read by clicking the "✅ Mark as Read" inline keyboard button appended to every broadcast message.

#### Scenario: Student clicks Mark as Read for the first time
- **WHEN** a student clicks the "✅ Mark as Read" button on a broadcast message
- **THEN** the system SHALL create an `Acknowledgment` document linking `studentId` and `broadcastId` with `acknowledgedAt` timestamp
- **THEN** the system SHALL increment `acknowledgedCount` on the corresponding `Broadcast` document by 1
- **THEN** the bot SHALL answer the callback query with the toast text "Marked as read! Good luck."
- **THEN** the bot SHALL edit the student's broadcast message to remove the inline keyboard (button disappears)

#### Scenario: Student clicks Mark as Read a second time
- **WHEN** a student clicks the "✅ Mark as Read" button on a broadcast where an `Acknowledgment` already exists for their `studentId` + `broadcastId` pair
- **THEN** the bot SHALL answer the callback query with an alert: "Already marked as read."
- **THEN** the `acknowledgedCount` SHALL NOT be incremented again

### Requirement: Prevent duplicate acknowledgments
The system SHALL enforce uniqueness of `(studentId, broadcastId)` pairs in the `Acknowledgment` collection.

#### Scenario: Duplicate acknowledgment insert is attempted
- **WHEN** the system attempts to create a second `Acknowledgment` for the same student and broadcast
- **THEN** the database operation SHALL fail gracefully (unique index or pre-check) without throwing an unhandled error
