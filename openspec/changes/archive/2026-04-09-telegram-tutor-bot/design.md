## Context

This is a greenfield Telegram bot for educational use. Teachers want to send structured homework, reminders, and extra activities to students with built-in delivery tracking and read receipts. Students already communicate via Telegram, so a bot is a natural integration. There is no existing codebase — the project directory contains only TypeScript config files. The stack is Node.js + TypeScript with `telegraf` and MongoDB via Mongoose.

## Goals / Non-Goals

**Goals:**
- Clean, layered architecture separating Telegraf handlers (controllers) from database operations (services)
- Student self-registration via `/start` with Telegram contact sharing
- Admin-only `/broadcast` wizard supporting text, photo, document, and audio media types
- Read receipt tracking with inline keyboard buttons, Acknowledgment documents in MongoDB, and live-updating channel summary messages
- Graceful handling of 403 Forbidden errors during mass broadcast

**Non-Goals:**
- Multi-teacher role management (single `TEACHER_ADMIN_ID` env var covers the use case)
- A web dashboard or REST API
- File storage beyond Telegram's own `file_id` references
- Push notifications or scheduled broadcasts
- Localization / i18n

## Decisions

### D1: Telegraf Scenes/WizardScene for the broadcast flow
**Decision**: Use `telegraf`'s `Scenes.WizardScene` to manage the multi-step broadcast flow (prompt → content receipt → confirmation → execution).  
**Rationale**: WizardScene manages step-level state automatically via `ctx.wizard.state`, eliminating the need for manual state machines or session middleware. This pairs well with `session` middleware from `telegraf`.  
**Alternative considered**: Inline conversation state stored in MongoDB — rejected because it adds latency and complexity for a single-teacher interaction.

### D2: Project directory structure (layered architecture)
```
src/
  bot/
    scenes/           # Telegraf WizardScene definitions
      broadcastWizard.ts
    handlers/         # Event/command handlers
      startHandler.ts
      callbackHandler.ts
    middleware/       # e.g., adminGuard middleware
      adminGuard.ts
  db/
    models/           # Mongoose schemas & models
      Student.ts
      Broadcast.ts
      Acknowledgment.ts
    services/         # Database business logic
      studentService.ts
      broadcastService.ts
      acknowledgmentService.ts
  config.ts           # Env var loading via dotenv
index.ts              # Entry point: DB connect + bot launch
```
**Rationale**: Clear separation allows services to be tested independently of Telegraf. Handlers remain thin, delegating all persistence to services.  
**Alternative**: Flat structure inside a single `bot.ts` — rejected as it would become unmanageable quickly.

### D3: `callback_data` format for read receipts
**Decision**: `callback_data` on the "Mark as Read" inline button will be `read_<broadcastId>` (e.g., `read_64a1b2c3d4e5f678901234ab`).  
**Rationale**: Simple string prefix makes routing trivial with `bot.action(/^read_(.+)$/, ...)`. Broadcast ObjectId is 24 hex chars so total payload is well under Telegram's 64-byte limit.

### D4: Channel summary update via `editMessageText`
**Decision**: Store the Telegram `message_id` of the tracking channel summary as `trackingMessageId` on the `Broadcast` document. On each acknowledgment, fetch fresh `acknowledgedCount` from MongoDB and call `ctx.telegram.editMessageText` with the updated count.  
**Rationale**: Editing a single message is more readable for the teacher than posting per-acknowledgment updates. The stored `message_id` makes it possible to target the exact message without scanning channel history.

### D5: Media-type agnostic broadcast delivery
**Decision**: A `sendBroadcastToStudent(student, broadcast, bot)` utility dispatches the correct Telegraf send method based on `broadcast.type` ('text' → `sendMessage`, 'photo' → `sendPhoto`, 'document' → `sendDocument`, 'audio' → `sendAudio`). All paths attach the inline keyboard.  
**Rationale**: Centralizing dispatch keeps the WizardScene execution step clean and DRY.

## Risks / Trade-offs

- **Large student base latency** → Telegram rate-limits bots to ~30 messages/second to different users. For large groups, sequential delivery will be slow. *Mitigation*: Add a small delay (e.g., 50ms) between sends; note this is acceptable for the described educational scale.
- **`file_id` portability** → Telegram's `file_id` is tied to the bot that uploaded/received the file. *Mitigation*: Since only one bot sends and receives, this is not a problem.
- **Blocking without knowing** → If a student blocks the bot before a broadcast, the 403 error is caught per-student and logged; `totalSentCount` reflects only successfully delivered messages.
- **WizardScene session persistence** → By default, `telegraf` session is in-memory. If the process restarts mid-wizard, the teacher's session is lost. *Mitigation*: Document that the teacher should restart `/broadcast` if the bot restarts. A persistent session store is a future improvement.
- **Single admin ID** → Only one `TEACHER_ADMIN_ID` is supported. Adding multi-teacher support would require a role system and DB changes.

## Migration Plan

1. Clone/initialize the repo with `npm install`
2. Copy `.env.example` to `.env` and fill in all four environment variables
3. Start MongoDB (local or Atlas)
4. Run `npm run dev` (uses `ts-node` + `nodemon`) or `npm run build && npm start` for production
5. First teacher runs `/broadcast` to test; students register via `/start`

**Rollback**: Stop the Node.js process; no schema migrations are required (MongoDB is schema-flexible).

## Open Questions

- Should `totalSentCount` reflect the number of students at time of send, or only successful deliveries? *(Decision: successful deliveries, excluding 403 errors — provides more accurate denominator for read rate.)*
- Should the inline "Mark as Read" button be removed from the student's message after they click it? *(Decision: yes — edit the message to remove the inline keyboard via `editMessageReplyMarkup` so the button can't be double-clicked.)*
