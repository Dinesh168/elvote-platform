# Test cases: task-marking (spec docs/specs/task-marking.md)

| TC-ID | REQ | Steps | Expected | Type |
|---|---|---|---|---|
| TC-TM-1 | TM1 | Visits task, To visit tab; voter kept after marking | `inTaskView` false for the visited voter, but the kept voter is still in the list | unit |
| TC-TM-2 | TM1 | Older task with group rule Target; voter marked Ours and kept | kept voter stays; after keep cleared it is out | unit |
| TC-TM-3 | TM1 | Kept voter that no longer fits the task view | open card shows "will leave this list" | unit |
| TC-TM-4 | TM2 | Visits task; 2 visited Ours, 1 unvisited | chip base counts all 3 (Ours = 2) on either tab | unit |
| TC-TM-5 | TM2 | Group chip Ours picked in a visits task | list ignores the tab (visited + not visited); tab switch hidden | unit |
| TC-TM-6 | TM2 | Visited voter card in a visits task | head shows "Visited" tag | ui |
| TC-TM-7 | TM3 | GroupPicker value our, tap Ours | onPick(null) | ui |
| TC-TM-8 | TM3 | GroupPicker value our, tap Target | onPick('target') | ui |
| TC-TM-9 | TM3 | VoterRow open, group our, tap Ours | onGroup(voter, null) | ui |
| TC-TM-10 | TM3 | Clear toast text en / hi / pa | "mark removed" strings exist in all three | unit |
| TC-TM-11 | TM4 | Voter with number, open card | Call and Edit number shown | ui |
| TC-TM-12 | TM4 | Edit number → type a new valid number → done | onPatch(v, { mobile: new }) | ui |
| TC-TM-13 | TM4 | Edit number → clear the box / type 5 digits → done | onPatch not called | ui |
| TC-TM-14 | TM4 | Edit number → same number → done | onPatch not called, box closes | ui |
| TC-TM-15 | TM4 | Person without addPhone ability | no Edit number | ui |
| TC-TM-16 | TM5 | Met toast | no Undo (VoterListScreen passes no undo for Met) | manual |
| TC-TM-18 | TM6 | Link for a task with a next voter | `/h-list` with task, open, from = Tasks | unit |
| TC-TM-19 | TM7 | Voters tab (not pushed) gets task=X | no task used; pushed page gets X | unit |
| TC-TM-20 | TM6 | Tasks screen uses the task link (not `/voters`) | source has taskLink, no `pathname: '/voters'` | unit |
| TC-TM-17 | all | Web build, a visits task on 360-wide phone: mark Ours, Met, tap Ours again, edit number | behaviours as spec | manual |

## Results (2026-12-08)
- TC-TM-1..15: pass (`src/features/tasks/taskView.test.ts`, `src/features/voters/taskMarking.test.tsx`). Written first; failed for the right reasons (no taskView module; tap on selected group re-picked it; no Visited tag; no Edit number; keypad Done did not save).
- Full app suite 422/422 (90 suites), twice in a row; tsc clean. One earlier run had a "failed to run" suite from the known gifted-charts timer flake (passes alone and on rerun).
- TC-TM-16: code check — Met toast has no `undo` (VoterListScreen onMet).
- TC-TM-17: manual, owner on a phone after the OTA.
- Found while testing: the keypad Done key only closed the keyboard (doneProps replaced the save handler), so a number was saved only when the box lost focus. Fixed: Done saves; a guard stops a double send.
- TC-TM-18..20 (TM6/TM7, 2026-12-08 second round): written first, failed (no taskLink / taskIdFor; Tasks linked to `/voters`), now pass. Full app suite 425/425; tsc clean.
