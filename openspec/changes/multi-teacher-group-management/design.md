## Context

The current iteration of the Tutor Bot relies on a single teacher sending broadcasts globally, with a single list of students automatically registered and tracked by the `Student` schema. With Phase 2, multiple teachers will share the bot platform. Thus, the system needs entities to track `Teacher`s and allow them to manage multiple `Group`s. `Student`s will request to join particular groups, which allows teachers to curate their rosters and send targeted broadcasts.

## Goals / Non-Goals

**Goals:**
* Add MongoDB schemas for `Teacher`, `Group`, and `GroupMembership`.
* Update `Student` schema to decouple from global status to localized group relationships.
* Update `Broadcast` schema to point to specific groups.
* Update bot middleware to identify Teachers versus Students and route them to different UIs.
* Implement a robust Teacher interface encompassing creating groups, responding to student approval requests, managing active rosters, and selective broadcasting.
* Update Tracking Channel integration to format the message and reference groups.

**Non-Goals:**
* Dynamic adding of Teachers through bot commands (Teacher creation will mostly be pre-defined or manual DB entry for initial stage).
* Complex roles for teachers (no super-admin vs teacher).
* Scheduling or queueing broadcasts in advanced CRON intervals.
* Pagination for large rosters exceeding Telegram's single keyboard limitations (assuming small groups for now).

## Decisions

*   **Database Relationships:**
    *   One-to-Many: `Teacher` to `Group`.
    *   Many-to-Many (via junction): `Student` to `Group` (through `GroupMembership`). This `GroupMembership` will track individual status (pending, approved, rejected, removed) for strict roster and UI logic.
*   **Routing Logic:** We'll execute this inside `/start` or via an auth-based middleware `adminGuard.ts` (needs adapting). A user ID check against `Teacher` will classify them and return the appropriate initial scene/menu.
*   **Interactive Teacher Approval:** When a student registers and selects a Group to join, we'll message the respective Teacher directly via `telegramId` using an InlineKeyboard with actions like `approve_student_<groupId>_<studentId>` and `reject_student_<groupId>_<studentId>`.
*   **Broadcast Filtering:** Instead of `Student.find({})`, broadcasts will now look up `GroupMembership.find({ groupId, status: 'approved' })` and map over references. Populating `Student` and sending broadcasts strictly to that filtered list.

## Risks / Trade-offs

*   **[Risk] Concurrency Issues on Approvals**: A teacher rapidly clicking approve/reject, or multiple requests stacking up.
    *   **Mitigation**: Disable buttons via `editMessageReplyMarkup` upon answering `callback_query` and gracefully handling double-clicks.
*   **[Risk] Stale tracking messages/data**: If a `student` is `removed` from a `group` while an unacknowledged broadcast exists.
    *   **Mitigation**: Acknowledgments for past broadcasts are safely tied to the `Broadcast` object (which is independent of current membership state at read time), so stat calculation is minimally affected. But we will not attempt to rewrite past total values.
*   **[Risk] Telegram Limitations for UI Lists**: Dropping 50+ students in an InlineKeyboard for Roster Management might exceed limits.
    *   **Mitigation**: For now, keep it simple. Future updates might require a Wizard structure for pagination.
