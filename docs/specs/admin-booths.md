# Admin manages a volunteer's booths, safely  (REQ AB1–AB17) · status: built

## Goal
A team admin can add or remove booths for their own volunteers, without losing any volunteer's work, without leaving
voter data on phones that no longer need it, and with the 17 risks found on 2026-12-07 handled. Owner 2026-12-07:
"fix all issues then tell me" (the list in this spec), defaults below taken as confirmed.

## Users & entry points
- Team admin (phone + website): Team → Approved → a volunteer's row → **Booths** button → booth sheet.
- Super-admin (existing pages): same server rules (history, old/new in the log, "changed by someone else" guard).
- Volunteer (phone + website): finds out on their own; nothing to do.

## Decisions (defaults, owner "fix all")
- D1 Grace for offline work: **14 days** after a booth is removed.
- D2 Admin limit: **50 booths** per volunteer (approve and edit). Super-admin: no limit (SB7). Volunteer's own request: 10 (unchanged).
- D3 Crowded booth warning at **3 or more** volunteers on one booth.
- D4 New feature switch **"Admins change booths"** (`editBooths`), On for every team; the super-admin can turn it off per team.
- D5 An admin cannot change booths of a volunteer the provider (super-admin) disabled.

## Requirements

### AB1 Offline work done before a removal is accepted (issue #1)
- Every booth a volunteer holds has a from–to record (`membership_booth_history`). A voter change for a booth the
  volunteer no longer has is accepted when the phone time of the change (`clientAt`) falls inside a period they held
  that booth, and that period ended at most 14 days ago (D1). Otherwise refused as today (`booth_forbidden`).
- Acceptance: Given booth 33 removed at 10:00, When a change made at 09:30 arrives at 12:00, Then it is saved; a change
  made at 10:30 is refused; a change for a booth never held is refused; a change for a booth removed 15 days ago is refused.

### AB2 The phone finds out (issue #2)
- Server sends a push "Your booths changed" (Added: … · Removed: …) in the volunteer's language.
- Phone reloads the volunteer's booths when the app opens, comes back to the front (at most once a minute), and when
  that push arrives.

### AB3 Unsent-changes warning (issue #3)
- Admin sheet shows "<name> has N changes not sent yet (last sync …). Removing booth 33 now…" and the button becomes
  "Remove anyway and save" (same as the super-admin picker).

### AB4 Clear message for a refused change (issue #4)
- The "Needs attention" text becomes: "Booth N is no longer yours. Show this to your admin, or remove it."

### AB5 Removed booth's voters leave the phone (issue #5, privacy)
- When a booth is no longer the volunteer's and nothing for it is waiting to be sent, its voter list is deleted from the phone.
  If something is waiting, the list stays until it is sent (then deleted on the next check).

### AB6 Selected booth moves (issue #6)
- If the booth on screen was removed, the phone switches to the first remaining booth.

### AB7 Never zero booths (issue #7)
- Save is refused with an empty list (server 422; button disabled with "Pick at least one booth").

### AB8 New booth is ready offline (issue #8)
- A newly added booth's voter list is downloaded in the background as soon as the phone notices it.

### AB9 Shared and crowded booths (issue #9)
- Each booth row shows the other volunteers who have it ("also: …"). Adding a booth that would then have 3 or more
  volunteers shows "Booth 97 will have 3 volunteers" (allowed, only a warning).

### AB10 History is kept (issue #10)
- Removing a booth never deletes voter work, visits or who-did-what (already true; covered by a test).

### AB11 Booth history and full log (issue #11)
- Every booth change on any path (admin, super-admin team page, Users page, approve, add volunteer, remove member)
  records from/to in `membership_booth_history` and logs before, after, added and removed.

### AB12 Tasks impact (issue #12)
- Before saving, the sheet shows "Removing these booths takes N open tasks away from <name>: <task names>" when a task
  would have none of the volunteer's booths left.

### AB13 Approve only pending requests (issue #13, live bug)
- Approve works only on a pending request; anything else is refused (409 `not_pending`) and nothing changes.

### AB14 One set of booth rules (issue #14)
- Admin approve and edit: 1–50 booths (D2); every path accepts only booths that exist (not deleted) in the assembly.

### AB15 Admin scope (issue #15)
- Only volunteers of the admin's own team, only approved, never admins; not when the provider disabled the volunteer
  (D5, 403 `paused_by_provider`); not when the team's `editBooths` switch is off (403 `feature_off`).

### AB16 Two people editing at once (issue #16)
- A save carries the booth list it started from (`before`). If the list changed meanwhile, it is refused
  (409 `booths_changed`, "Changed by someone else. Close and open again.") and nothing changes. Optional on the
  super-admin routes (older pages keep working), required on the admin route.

### AB17 Dashboard counts only approved booths (issue #17)
- Volunteers per booth (map, workers) count only approved booths, not booths someone only asked for.

### AB18 Removed booths are never offered (owner 2026-12-07, after testing: "he should not get those option itself")
- Bug: the volunteer's booth chooser showed a saved list; if the app did not notice the change (notification missed, app
  never left the screen, update not yet applied), booths 1 and 2 were still offered and opening one said
  "Could not load (the server answered 403)".
- Fix: (a) opening the booth chooser reloads the booths first and it lists only booths the volunteer holds now (saved
  list when offline); (b) a booth refused by the server (403 `booth_forbidden`) reloads the booths at once, moves to a
  booth they still have, and says "This booth is no longer yours" (no retries); (c) while the app is open the booths are
  re-checked every 5 minutes.
- Acceptance: Given booths 1 and 2 were removed, When the volunteer opens the chooser, Then 1 and 2 are not listed;
  When the screen was still on booth 1, Then it moves to booth 3 with the message, not the 403 text.
- App only; no server or data change.

### AB19 Team list row laid out properly (owner 2026-12-07: "volunteer card is messed up - not proper")
- Bug: after AB15 each approved row on a phone held Call + Booths + Disable beside the text, which squeezed the name,
  booths, today/total and last-sync lines into a narrow column.
- Fix (layout only, every action kept):
  - Phone / narrow web: the text uses the full row width; the buttons sit in their own bar under the text, equal widths
    (Call · Booths · Disable/Enable for volunteers; Call only for admins). The bar is outside the row's tap area, so a
    tap between buttons does not open the summary. Tapping the text still opens the summary.
  - Wide web table: the Booth column shows the numbers with the Booths button; Access holds only Disable / Enable; Call
    stays in its own column.
- Acceptance: Given an approved volunteer Suraj, When the Team page shows Volunteers on a phone, Then an action bar under
  his row holds Call Suraj, Booths Suraj, Disable Suraj and none of them is inside the row's tappable area; Boss (admin)
  has only Call. On the wide table Booths Suraj sits in the Booth column and Access has only Disable.
- App only; no server or data change.

### AB20 Booth picker fits the phone; Save always in view (owner 2026-12-07: "i need to scroll to bottom to see done and save booths… each assembly will have 100+… ui should fit in all mobile")
- Bug: the open list (fixed 360 high, 100+ booths) pushed Done and Save below the screen; on small phones even the list did
  not fit, so the sheet and the list both scrolled.
- Fix (layout only, every function kept), for the admin Team → Booths sheet, the super-admin team-page sheet and the
  super-admin Users page:
  1. In the two sheets, a fixed bar at the bottom holds the Add / Remove line, the unsent-changes warning, "keep at least
     one booth", any save error and Save. It never scrolls away. Crowded-booth and tasks-lost notes stay in the sheet
     under the picker. The Users page keeps the bar under the picker (it is a page, not a sheet).
  2. Done sits at the top of the open list, beside the search box (so it never wraps onto its own line).
  3. The list's height comes from the screen: screen height minus the status bar, sheet title, Save bar and the
     picker's own top part (measured, so large fonts are counted), between 100 and 420. Only the list scrolls. On the
     wide web the dialog's own limit (85 % of the window) is counted too.
     A sheet with a Save bar may use the full screen height (other sheets unchanged). Opening the list scrolls the sheet
     to the top. While the phone keyboard is open (typing a search) the Save bar is hidden and the sheet stays above
     the keyboard.
  4. In the sheets the picker's "Booths" caption is not shown (the title says it).
- Acceptance: Given 120 booths on a 360×640 phone, When the admin opens the list, Then search, All / Selected / Done, the
  list and Save are all on screen without scrolling the sheet; ticking a booth and pressing Save saves. Same on 390×844
  and 430×932; on 320×568 without the unsent warning.
- Checked on the web build (2026-12-08, Punjabi, 130 booths): no sheet scrolling on 320×568, 360×640 (also with the unsent
  warning), 390×844, 430×932 and a 1100×680 desktop window; list 135 / 207 (151 with warning) / 411 / 420 / 110 px.
- Known gap: on a 320×568 phone (iPhone SE 1st gen) with the unsent warning showing, the sheet may scroll a little; Save
  stays in view.
- App only; no server or data change.

## Data / API changes
- Core migration `019_booth_history.sql`: new table `membership_booth_history (id, membership_id, part_no, from_at,
  to_at, added_by, removed_by)`; open rows back-filled for every booth held today (from = decision time). No change to
  existing rows or tables.
- New: `GET /v1/m/:mid/team/:membershipId/booths` → `{ booths, unsent, lastSyncAt, tasks: [{ id, name, parts|null }] }`.
- New: `PUT /v1/m/:mid/team/:membershipId/booths` `{ booths (1–50), before }` → `{ booths, added, removed }`.
- Changed: approve (pending only, 50); super-admin booth routes accept optional `before`; all booth writes go through
  one function (`lib/boothAssign.ts`).
- New push type `booths_changed`. New feature key `editBooths`.

## Non-functional
- Security: team scope from the caller's membership (never the body); bound SQL only; every change logged.
- Privacy (DPDP): voter lists of removed booths are deleted from phones (AB5).
- Offline: AB1 + AB5 + AB8; nothing is ever dropped silently.
- Performance: the grace check runs only for a refused change (rare); history table indexed by membership + booth.
- a11y / i18n: sheet controls labelled; texts in en / hi / pa.

## Out of scope / known gaps
- Issues (problems reported by volunteers) created offline for a removed booth are still refused (they are few and shown
  to the volunteer to resend); only voter changes get the 14-day grace.
- Old phone apps (before this update) get the push but reload booths only on restart.
