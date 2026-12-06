# Test cases: per-task visits (spec docs/specs/task-visits.md)

| TC-ID | REQ | Steps | Expected | Type | Result |
|---|---|---|---|---|---|
| TC-TV-1..4 | V1/V3 | Two tasks; Met ✓ twice on one voter, group inside task 1 on another, a change outside any task | task 1 done = 2, task 2 = 0; then Met ✓ for task 2 → 1; by volunteer = 2 | api | ✅ |
| TC-TV-5 | V1 | Met ✓ for a task that starts later; group + that task | 409 task_closed; the group saves, no visit | api | ✅ |
| TC-TV-6 | V2 | Volunteer task list | mode visits; visited = the two voters | api | ✅ |
| TC-TV-7 | V4 | A task made before the change (progress_mode contacts) | keeps "any contact during the dates" | api | ✅ |
| TC-TV-8 | V2 | Phone progress / next voter in a visits task | done = this task's visits; a voter met before is still "to visit" | unit | ✅ |
| TC-TV-9 | V2 | Met ✓ offline | counts at once for that task only | unit | ✅ |
| TC-TV-10 | V2/V3 | Screens | Met ✓ on the card, To visit / Done in the list, See by Volunteer on the task page | unit | ✅ |
| TC-TV-11 | all | Owner: make two tasks; as volunteer open task 1 → Met ✓; task 2 → still "To visit"; admin sees by volunteer | as described | manual | pending owner |
