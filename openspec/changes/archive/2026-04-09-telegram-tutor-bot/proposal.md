## Why

Teachers need a reliable, structured way to distribute homework, extra activities, and reminders to students via Telegram — with built-in delivery tracking and acknowledgment (read receipts) — without relying on informal group chats that lack accountability. A dedicated bot with a student onboarding flow and a teacher-facing tracking channel fills this gap now, as Telegram is already the primary communication tool for many educational communities.

## What Changes

- Introduce a new Telegram bot application built with Node.js + TypeScript using the `telegraf` library
- Add MongoDB/Mongoose data layer with three core schemas: `Student`, `Broadcast`, and `Acknowledgment`
- Implement a student self-onboarding flow (`/start`) that captures contact info via Telegram's native contact sharing
- Implement an admin-restricted `/broadcast` wizard (Telegraf Scenes) for teachers to compose and send homework/reminders in multiple media formats (text, photo, PDF/document, audio)
- Add "✅ Mark as Read" inline keyboard buttons on every broadcast message for read-receipt tracking
- Integrate a Telegram tracking channel where a live-updating summary message reflects real-time read counts
- Handle 403 Forbidden errors gracefully during broadcast loops (for students who have blocked the bot)

## Capabilities

### New Capabilities

- `student-onboarding`: `/start` command flow to register students by capturing their Telegram contact (phone number + name) and persisting to MongoDB
- `teacher-broadcast`: Admin-restricted `/broadcast` wizard using Telegraf Scenes for multi-step content collection (type detection, confirmation), mass delivery to all registered students across all supported media formats
- `read-receipt-tracking`: Inline keyboard "Mark as Read" acknowledgment flow — creates `Acknowledgment` records, increments counts on `Broadcast`, answers callback queries, removes inline button from student message, and live-edits the tracking channel summary
- `teacher-tracking-channel`: On successful broadcast, posts a formatted summary to a configured Telegram channel with live-updating read counts via `editMessageText`

### Modified Capabilities

## Impact

- **New project**: This is a greenfield TypeScript bot application; no existing code is modified
- **Dependencies**: `telegraf`, `mongoose`, `dotenv`, `typescript`, `ts-node`, `@types/node`
- **Environment variables required**: `BOT_TOKEN`, `MONGO_URI`, `TEACHER_ADMIN_ID`, `TRACKING_CHANNEL_ID`
- **MongoDB collections created**: `students`, `broadcasts`, `acknowledgments`
- **Telegram API features used**: `sendMessage`, `sendPhoto`, `sendDocument`, `sendAudio`, `editMessageText`, `answerCallbackQuery`, Reply Keyboards, Inline Keyboards
