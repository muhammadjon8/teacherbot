## 1. Database Schema Updates

- [x] 1.1 Create `Teacher` Mongoose schema (`telegramId`, `firstName`, etc.)
- [x] 1.2 Create `Group` Mongoose schema (`teacherId`, `name`, `createdAt`)
- [x] 1.3 Create `GroupMembership` Mongoose schema (`studentId`, `groupId`, `status`, `requestedAt`, `resolvedAt`)
- [x] 1.4 Update `Student` Mongoose schema (ensure `telegramId`, `phoneNumber`, `firstName`, `lastName`)
- [x] 1.5 Update `Broadcast` Mongoose schema to include `teacherId`, `groupId`, `type`, etc.

## 2. Routing Logic and Core Middleware

- [x] 2.1 Update `/start` handler to check user's `telegramId` against the `Teacher` collection
- [x] 2.2 Implement `Teacher Main Menu` ("📁 My Groups", "➕ Create Group", "📢 Broadcast", "👥 Manage Roster")
- [x] 2.3 Modify `/start` flow to route non-teachers to the `Student Onboarding/Join Group` flow
- [x] 2.4 Implement student onboarding step that asks the student to select a target `Teacher` and then a target `Group`

## 3. Group and Roster Management (Teacher)

- [x] 3.1 Implement "Create Group" callback logic to prompt for a name and save to `Group` collection
- [x] 3.2 Implement logic to alert the Teacher when a student requests to join (Pending Request Notification)
- [x] 3.3 Implement `callbackHandler` reactions for `[ ✅ Accept ]` and `[ ❌ Reject ]` student join requests
- [x] 3.4 Implement "Manage Roster" selection UI: display all `approved` students for a selected group
- [x] 3.5 Implement confirmation and removal logic for a student in "Manage Roster" interface

## 4. Targeted Broadcasting

- [x] 4.1 Update the `/broadcast` command or menu button to initiate the broadcast wizard for the authorized Teacher
- [x] 4.2 Modify broadcast wizard step 1 to prompt the teacher to select one of their `Group`s
- [x] 4.3 Update the broadcast delivery loop to fetch students from `GroupMembership.find({ groupId, status: 'approved' })`
- [x] 4.4 Update `BroadcastService` tracking channel integration to use the Phase 2 layout (include Teacher info and Group info)
- [x] 4.5 Ensure `AcknowledgmentService` successfully updates the tracking channel while preserving the new layout format
