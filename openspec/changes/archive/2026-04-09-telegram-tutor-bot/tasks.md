## 1. Project Setup & Configuration

- [x] 1.1 Install npm dependencies: `telegraf`, `mongoose`, `dotenv` and dev dependencies `typescript`, `ts-node`, `nodemon`, `@types/node`
- [x] 1.2 Create `src/config.ts` that loads and exports `BOT_TOKEN`, `MONGO_URI`, `TEACHER_ADMIN_ID`, and `TRACKING_CHANNEL_ID` from `.env` via `dotenv`
- [x] 1.3 Create `.env.example` with placeholder values for all four required environment variables

## 2. Mongoose Models

- [x] 2.1 Create `src/db/models/Student.ts` with schema: `telegramId` (Number, unique), `phoneNumber`, `firstName`, `lastName` (optional), `joinedAt` (Date)
- [x] 2.2 Create `src/db/models/Broadcast.ts` with schema: `teacherId` (Number), `type` (Enum: text/photo/document/audio), `textContent`, `fileId`, `sentAt`, `trackingMessageId` (Number), `totalSentCount`, `acknowledgedCount` (default 0)
- [x] 2.3 Create `src/db/models/Acknowledgment.ts` with schema: `studentId` (ref Student), `broadcastId` (ref Broadcast), `acknowledgedAt` (Date); add a unique compound index on `(studentId, broadcastId)`

## 3. Database Services

- [x] 3.1 Create `src/db/services/studentService.ts` with functions: `upsertStudent(data)` (findOneAndUpdate upsert by telegramId), `getAllStudents()`
- [x] 3.2 Create `src/db/services/broadcastService.ts` with functions: `createBroadcast(data)`, `incrementAcknowledgedCount(broadcastId)`, `updateTrackingMessageId(broadcastId, messageId)`
- [x] 3.3 Create `src/db/services/acknowledgmentService.ts` with functions: `findAcknowledgment(studentId, broadcastId)`, `createAcknowledgment(studentId, broadcastId)`

## 4. Bot Middleware & Utilities

- [x] 4.1 Create `src/bot/middleware/adminGuard.ts` — middleware that checks `ctx.from?.id === TEACHER_ADMIN_ID` and calls `next()` or replies "Unauthorized"
- [x] 4.2 Create a `sendBroadcastToStudent(bot, student, broadcast, inlineKeyboard)` utility in `src/bot/utils/sendBroadcast.ts` that dispatches `sendMessage`, `sendPhoto`, `sendDocument`, or `sendAudio` based on `broadcast.type` and catches 403 errors per-student

## 5. Student Onboarding Handler

- [x] 5.1 Create `src/bot/handlers/startHandler.ts` that handles the `/start` command: reply with welcome message + Reply Keyboard with `request_contact: true`
- [x] 5.2 In `startHandler.ts`, add a `contact` message handler that calls `upsertStudent()` with the received contact data and replies with the success message, removing the Reply Keyboard

## 6. Broadcast Wizard (WizardScene)

- [x] 6.1 Create `src/bot/scenes/broadcastWizard.ts` with a `Scenes.WizardScene` named `'broadcast-wizard'`
- [x] 6.2 Implement Step 1: prompt the teacher to send the homework/reminder content
- [x] 6.3 Implement Step 2: receive the teacher's message, detect type (text/photo/document/audio), extract `fileId` + caption, store in `ctx.wizard.state`, then ask for confirmation with student count
- [x] 6.4 Implement Step 3: read confirmation reply; on "Yes" proceed to execution, on "No" exit wizard with cancel message
- [x] 6.5 Implement Step 4 (execution): call `getAllStudents()`, loop through students sending via `sendBroadcastToStudent` utility, create `Broadcast` doc, post summary to tracking channel, save `trackingMessageId`

## 7. Acknowledgment (Read Receipt) Handler

- [x] 7.1 Create `src/bot/handlers/callbackHandler.ts` that listens for `bot.action(/^read_(.+)$/, ...)`
- [x] 7.2 In the callback handler: extract `broadcastId` from `callback_data`, resolve `studentId` from `ctx.from.id` via `studentService`
- [x] 7.3 Check for existing `Acknowledgment`; if found, answer callback with "Already marked as read." alert and return
- [x] 7.4 If new: create `Acknowledgment`, increment `acknowledgedCount` on `Broadcast`, answer callback with "Marked as read! Good luck." toast
- [x] 7.5 Edit the student's original message to remove the inline keyboard via `ctx.editMessageReplyMarkup({ inline_keyboard: [] })`
- [x] 7.6 Fetch updated `Broadcast`, then call `ctx.telegram.editMessageText` on `TRACKING_CHANNEL_ID` with `trackingMessageId` to update the "Read by: X / Y" line

## 8. Bot Entry Point & DB Connection

- [x] 8.1 Update `index.ts`: connect to MongoDB via `mongoose.connect(MONGO_URI)`, then initialize the Telegraf bot with `BOT_TOKEN`
- [x] 8.2 Register `session()` middleware and `Stage` with the `broadcastWizard` scene
- [x] 8.3 Register the `startHandler`, `callbackHandler`, and `/broadcast` command (guarded by `adminGuard`) that enters the wizard scene
- [x] 8.4 Call `bot.launch()` and handle `SIGINT`/`SIGTERM` for graceful shutdown

## 9. Verification & Smoke Testing

- [x] 9.1 Run bot locally (`npm run dev`), send `/start` as a student, share contact, and verify `students` collection in MongoDB
- [x] 9.2 As teacher, run `/broadcast`, send a text message, confirm, and verify all students receive the message with the "Mark as Read" button
- [x] 9.3 As teacher, run `/broadcast` with a photo, verify correct delivery and `Broadcast` doc with `type: 'photo'`
- [x] 9.4 Verify tracking channel receives summary and "Read by: 0 / N" count after broadcast
- [x] 9.5 Click "✅ Mark as Read" as a student, verify `Acknowledgment` is created, tracking channel updates to "Read by: 1 / N", and inline button disappears
- [x] 9.6 Click "✅ Mark as Read" again on the same broadcast, verify "Already marked as read." alert appears
