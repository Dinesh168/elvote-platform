# Marking inside tasks, clearing a mark, editing a number  (REQ TM1–TM7) · status: built

Owner request 2026-12-08: "task Met button is not proper on voter; when I open a task and mark Ours / Target it does
not reflect, the filter above shows zero only; clicking Ours twice should undo; after a mobile number is entered I
need to edit it, I only get Call". Owner decisions: a number can only be changed (not deleted); Met stays
not-undoable (no fake Undo).

## Goal
Inside a task, what the volunteer marks stays in front of them and the counts at the top move. A wrong mark can be
taken back by tapping it again. A wrong phone number can be corrected.

## Users & entry points
Volunteers and admins: Voters tab / Home shortcut list (`VoterListScreen`), house page (`HouseScreen`), a task opened
from Tasks (`/voters?task=…`). App only; no server or database change.

## Requirements

### TM1 Marked voter stays until the card closes
- Before: in a visits task on "To visit", Ours / Target / Opp or Met also records a visit, so the voter left the list at
  once (the "keep" rule ran after the task filter). In an older task with a group rule (e.g. Target voters) a voter
  marked Ours left at once too.
- Behaviour: the voter just marked (group, Met, phone, needs help, lives here) stays in the list with its card open
  until the card is closed, another voter is opened, or the To visit / Done tab changes. The open card says it will
  leave the list. Then it moves to Done / out of the task.
- Acceptance: Given a visits task on To visit, When Ours is tapped, Then the card stays, shows Ours and "Visited for
  <task>", Done (n) goes up by 1; When the card is closed, Then the voter is under Done, not To visit.

### TM2 Counts at the top count the whole task
- Before: All / Ours / Target / Opp / Not met counted only the current tab, so on To visit they stayed 0.
- Behaviour: inside a task the chip counts (and the Filter sheet counts) count every voter of the task, visited or not.
  Picking a group chip other than All lists those voters from the whole task; the To visit / Done switch shows only
  with All. A visited voter's card shows a "Visited" tag.
- Acceptance: mark 2 voters Ours inside a task → Ours chip shows 2; tap it → both are listed, tagged Visited.

### TM3 Tap the same group again to clear it
- Before: tapping the group a voter already has saved it again (same toast; in a task, another visit).
- Behaviour: tapping the selected Ours / Target / Opp clears the mark (voter back to Not met), with a toast
  "<name>: mark removed" and Undo (puts the group back). Same on the voter list, house page and inside tasks. Clearing
  does not add a visit; an earlier visit stays.
- Acceptance: voter Ours → tap Ours → Not met; Undo → Ours.

### TM4 Edit a saved phone number
- Before: once a number was saved the card showed only Call.
- Behaviour: when a voter has a number and the person may add phones, the card shows Call and "Edit number". Edit opens
  the +91 box filled with the number; a valid different 10-digit number is saved; the same number just closes the box;
  an empty or invalid number is never saved (a number can be changed, not deleted).
- Acceptance: change 98xxxxxx01 → 98xxxxxx02 → card's Call dials the new number; clearing the box saves nothing.

### TM5 Met has no fake Undo
- Before: the Met toast offered Undo that only closed the toast (visits cannot be taken back by design, task-visits V1).
- Behaviour: the Met toast has no Undo button. A wrong group is fixed with TM3.

### TM6 A task opens on its own page (owner 2026-12-08)
- Before: Tasks opened the task inside the Voters tab (`/voters?task=…`); the tab stayed inside the task (only a small
  removable chip showed it), so marks made later on the Voters tab counted as visits for that task. Seen in production:
  owner marked Our from the Voters tab (first-time filter), and the voter was already Done in the First-time task.
- Behaviour: Tasks opens the task as its own page in the Home stack (`/h-list?task=…`) with Back to Tasks and the path
  "Tasks › <task name>". The task cannot be removed from its page (no task chip; Clear all keeps the task).
- Acceptance: open a task, go Back; open the Voters tab and mark a voter → no visit is sent for any task.

### TM7 The Voters tab is never inside a task
- Behaviour: the Voters tab ignores a `task` link value (old links included); only the task page sends visits.
- Acceptance: `/voters?task=X` shows the plain voter list; a mark there carries no task.
- Visits already recorded on AC 151's First-time task during the owner's testing stay (owner: test data).

## Data / API changes
None. The server already accepts `group: null` and a changed `mobile` (backend-v2/src/lib/changes.ts).

## Non-functional
- Offline: all changes go through the outbox as before; clearing a group is a normal change (Undo works offline).
- Performance: counts are computed from the same in-memory booth list (no extra queries).
- a11y: Edit number is a 52-pt button with a label; the group buttons keep radio roles (selected → tap clears).
- i18n: new strings in en / hi / pa.
- Privacy: phone numbers are not logged; history stores only "mobile changed" (as before).

## Out of scope
Undoing a visit; deleting a phone number; server changes.
