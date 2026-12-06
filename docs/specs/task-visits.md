# Per-task visits  (REQ V1–V4) · status: built (production migration waits for owner "OK migration")

## Goal
Owner 2026-12-06: when a volunteer already met voters and the admin then creates a task, the volunteer must go again for
that task, and the admin must know who went. Each task is tracked on its own: three tasks = three separate visits
(open task → voter → Met; back → next task → voter → Met). Not "tap three times on one card".

## Decisions (owner, 2026-12-06)
1. A visit counts only during the task's dates.
2. A "Met ✓" button inside a task records a visit for that task only (no data change needed); a group / phone / note
   change made from inside that task also counts for that task only.
3. The admin sees the task by volunteer.
4. (Implementation) Tasks created before this change keep their old rule (any contact during the dates) so their numbers
   do not drop; new tasks use visits.

## Requirements
### V1 Record a visit for one task
- A change op may carry `task` (the task id). With nothing else it is a visit only ("Met ✓"). The server records the first
  visit of a voter for that task (drive_visits: who, when) if the task is the team's, not deleted, the change time is within
  its dates (India date) and the voter's booth is in the task. A visit-only change for a closed / other task is refused
  (409 task_closed / not_in_task) and shown as a problem; with other fields the fields still save and the visit is skipped.
- Works offline (the visit is queued with the other changes).
### V2 Volunteer: To visit / Done per task
- Tasks → a task → its voter list has To visit / Done; the voter card shows "Met ✓"; after it the card says Visited.
  Progress (done / of) and "next voter" use this task's visits only.
### V3 Admin: progress from visits; See by Volunteer
- Task progress (targeted voters with a visit for this task) per zone / block / area / booth, plus See by Volunteer
  (each volunteer's visits for this task).
### V4 Data
- New table drive_visits (state DB) with party row security; drives.progress_mode ('visits' | 'contacts').

## Non-functional
- Security: visits only for the caller's own booths (same rule as changes), tenant row security; no PII added.
- Offline: queued like changes; idempotent on opId.
- Scale: one row per (task, voter); primary key (drive_id, voter_id), index (drive_id, user_id).
