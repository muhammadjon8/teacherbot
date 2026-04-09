## ADDED Requirements

### Requirement: Post broadcast summary to tracking channel
Upon successful broadcast execution, the system SHALL send a formatted summary message to the Telegram channel identified by `TRACKING_CHANNEL_ID` and store its `message_id` in the `Broadcast` document.

#### Scenario: Broadcast is sent successfully
- **WHEN** the broadcast delivery loop completes
- **THEN** the bot SHALL send a message to `TRACKING_CHANNEL_ID` with the following format:
  ```
  📢 New Broadcast Sent
  Type: [text|photo|document|audio]
  Time: [formatted date/time]
  Preview: [first 50 chars of textContent, or "[photo]"/"[document]"/"[audio]" if no text]
  📊 Read by: 0 / [totalSentCount]
  ```
- **THEN** the bot SHALL save the returned `message_id` as `trackingMessageId` on the `Broadcast` document

### Requirement: Live-update tracking channel on acknowledgment
Each time a student acknowledges a broadcast, the system SHALL edit the summary message in the tracking channel to reflect the updated read count.

#### Scenario: Student acknowledges a broadcast
- **WHEN** an `Acknowledgment` is successfully created and `acknowledgedCount` is incremented
- **THEN** the bot SHALL call `editMessageText` on `TRACKING_CHANNEL_ID` with `trackingMessageId` to update the "Read by: X / Y" line to the new count

#### Scenario: Tracking channel message is missing
- **WHEN** `trackingMessageId` is null or undefined on the `Broadcast` document
- **THEN** the bot SHALL skip the channel edit and log a warning without throwing an error
