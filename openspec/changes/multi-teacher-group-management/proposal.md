## Why

The current bot architecture only supports a single teacher model. To scale and allow multiple teachers to manage their own separate groups, we need to introduce multi-teacher support, complete group management functionality, and a student approval workflow. This will also update the roster management and targeted broadcasting systems so that teachers can interact solely with their own validated students.

## What Changes

* **New Teacher Roles & Routing**: Introduction of multiple admin-pre-defined teachers and routing users upon `/start` (teacher menu or student menu).
* **Group Management**: Teachers can create groups, generating a Group document.
* **Student Approval Workflow**: Students can browse available teachers and groups, and request to join. Teachers get an interactive inline keyboard to approve or reject the student.
* **Roster Management**: Teachers can list approved students by group and flexibly remove them using an inline interactive menu.
* **Targeted Broadcasting**: Teachers can broadcast explicit content strictly to approved students within selected groups, featuring a new stat layout in the tracking channel.
* **Schema Updates**: Creation of `Teacher`, `Group`, `GroupMembership` models, and updates to the existing `Student` and `Broadcast` schemas.

## Capabilities

### New Capabilities
- `multi-teacher-support`: Adds support for pre-defined teachers and routing based on user status upon `/start`.
- `group-management`: Allows teachers to create and manage academic groups.
- `student-approval-workflow`: Handles students joining groups through a request -> approve/reject cycle.
- `roster-management`: Gives teachers the ability to display and remove specific students from their approved roster.

### Modified Capabilities
- `teacher-broadcast`: Update broadcast to target specific groups instead of globally, targeting only approved students.
- `teacher-tracking-channel`: Update template metrics to match the Phase 2 requirements logic.
- `student-onboarding`: Modify the student registration to pick from the list of teachers and request to join group.

## Impact

* **Collections**: Addition of `Teacher`, `Group`, `GroupMembership`. Modifications of `Student` and `Broadcast`.
* **Bot Menus**: Significant changes to the main menu for both Student and Teacher paths.
* **Callback Queries**: Extensive additions to callback handler for Teacher approval/rejections, group selections, and roster management.
* **Tracking Channel format**: Existing templates for tracking channel metrics are modified.
