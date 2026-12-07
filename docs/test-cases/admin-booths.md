# Test cases: admin manages a volunteer's booths (spec docs/specs/admin-booths.md)

| TC-ID | REQ-ID | Steps | Expected | Type |
|---|---|---|---|---|
| TC-AB-1 | AB13 | Admin calls approve on an already approved volunteer. | 409 `not_pending`; booths unchanged; no push, no log. | api |
| TC-AB-2 | AB13 | Admin approves a pending request. | 200; approved with those booths; history rows opened. | api |
| TC-AB-3 | AB14 | Admin approve / edit with 51 booths; with a deleted booth. | 422 both. 50 booths accepted (where they exist). | api |
| TC-AB-4 | AB15 | Admin edits a volunteer of another team; an admin; a pending person; a provider-disabled volunteer; team switch `editBooths` off. | 404 / 403 / 404 / 403 `paused_by_provider` / 403 `feature_off`. | api |
| TC-AB-5 | AB15 | Volunteer calls the admin route. | 403. | api |
| TC-AB-6 | AB7 | Admin saves an empty list. | 422. | api |
| TC-AB-7 | AB16 | Admin saves with `before` that is not the current list. | 409 `booths_changed`; nothing changes. Super-admin PUT with stale `before` → 409; without `before` → 200. | api |
| TC-AB-8 | AB11 | Admin adds 114, removes 112. | History: 112 closed (to_at set), 114 open; log `member.booths` has before / after / added / removed. | api |
| TC-AB-9 | AB2 | Same save. | A `booths_changed` notice for the volunteer with Added / Removed. | api |
| TC-AB-10 | AB1 | Booth removed; volunteer sends a change dated before the removal; one dated after; one for a booth never held; one removed > 14 days ago. | ok / `booth_forbidden` / `booth_forbidden` / `booth_forbidden`. | api |
| TC-AB-11 | AB10 | After removal, the volunteer's earlier work on that booth. | contact_events and voter_contacts rows unchanged. | api |
| TC-AB-12 | AB12 | GET booth info for a volunteer with an open task on booth 112 only. | `tasks` lists it with `parts` [112]. | api |
| TC-AB-13 | AB11 | Super-admin team-page PUT, Users-page PATCH, add volunteer, remove member. | History opened / closed on each path. | api |
| TC-AB-14 | AB17 | A pending request for booth X. | Not counted in volunteers-per-booth (map). | api |
| TC-AB-15 | AB2, AB5, AB6, AB8 | Booth refresh plan: before [1,2], after [2,3], selected 1, cached voters for 1 and 2, nothing waiting. | added [3], removed [1], selected → 2, delete cache 1, download 3. With a waiting change for booth 1: keep cache 1. Booth 9 cached, not held, nothing waiting: deleted. | unit |
| TC-AB-16 | AB12, AB9, AB3 | Editor helpers: tasks lost when removing; crowded booths; unsent warning. | Task with parts [1] lost when 1 removed and no other part held; task with parts null never lost; booth with 2 others → "will have 3". | unit |
| TC-AB-17 | AB4 | Text for `booth_forbidden` in en / hi / pa. | Says the booth is no longer yours and to show the admin. | unit |
| TC-AB-18 | AB3, AB7, AB9, AB12, AB16 | Admin booth sheet (rendered). | Summary "Add · Remove"; unsent warning + "Remove anyway"; crowded line; tasks line; Save sends `before`; empty list disables Save. | ui |
| TC-AB-19 | AB15, D4 | Team page: Booths button hidden when `editBooths` is off or for admins; shown for approved volunteers. | As described. | ui |
| TC-AB-20 | all | Owner on the live site / phone, AC 151 demo: admin adds and removes a booth for a test volunteer; volunteer's phone shows the new booth without restarting (push or reopen); removed booth's voters gone; offline mark made before removal is saved. | As described. | manual |
| TC-AB-21 | AB18 | Booth chooser opened; saved list has 1, 2, 3; the volunteer now holds only 3. | Only booth 3 listed; a booth check is asked for (forced). | ui |
| TC-AB-22 | AB18 | Voter list refused with 403 `booth_forbidden`. | Booth check runs at once; no retry; text "This booth is no longer yours…" (not the 403 text). Other errors unchanged. | unit |
| TC-AB-23 | AB18 | App open in volunteer mode for 10 minutes. | Booth check on open, then every 5 minutes; stops when closed. | unit |
| TC-AB-24 | AB18 | Owner: remove a booth while the volunteer's app stays open on that booth. | Within 5 minutes (or on opening the chooser / reopening) the booth disappears and the screen moves to a remaining booth. | manual |
| TC-AB-25 | AB19 | Team page, Volunteers tab: phone layout and wide table. | Phone: action bar under each row (Call, Booths, Disable for a volunteer; Call only for an admin), not inside the row's tap area; tapping the name opens the summary. Wide: Booths button in the Booth column, Access has only Disable. | ui |
| TC-AB-26 | AB20 | Admin booth sheet opened, list opened. | Save bar (Add / Remove, Save) is outside the sheet's scroll area; Done is in the list's top part (above the rows); no "Booths" caption in the sheet; Save from the bar saves. Users-page editor: bar inline, Done on top. | ui |
| TC-AB-27 | AB20 | Sizes for 320×568, 360×640, 390×844, 430×932 (status bar / home bar per phone), Save bar 94 high (154 with the warning), picker top 50 + 144. | List ≥ 100 and the open picker fits the sheet's rows on all four (320×568 without the warning); whole sheet ≤ screen; sheets without a bar keep 75 %; wide dialog bounded by its 85 % limit. Keyboard 300 open: sheet ≤ screen − keyboard. | unit |

## Results (2026-12-07)
- TC-AB-1 … TC-AB-14: **pass** (`backend-v2/test/99zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz-admin-booths.test.ts`, written first; all 12 failed before the code — TC-AB-1 reproduced the live approve bug). Server 448/448.
- TC-AB-15 … TC-AB-19: **pass** (`src/features/session/boothRefresh.test.ts`, `src/features/platform/boothPick.test.tsx`, `src/features/team/adminBooths.test.tsx`). App 388/388; tsc clean (app + server); eslint 0 errors (changed files clean).
- TC-SB-5 updated (admin limit 50), TC-SB-10 / TC-SB-14 updated (`before` sent), TC-SB-15 retired (it guarded the previous release only).
- Migration 019 rehearsed on a restored copy of production core (2026-12-07 17:06 UTC): existing tables identical, 496 open history rows = 496 held booths, 0 missing, second run harmless; copy dropped.
- TC-AB-20: owner, after deploy.
- TC-AB-21 … TC-AB-23 (AB18): **pass** (`src/features/common/boothSheet.test.tsx`, `src/features/session/boothGone.test.ts`, written first). App 392/392 (twice). TC-AB-24: owner.
- TC-AB-25 (AB19): **pass** (`src/features/team/adminBooths.test.tsx`, written first; failed with no action bar before the fix). App 393/393; tsc clean; eslint clean on changed files.
- TC-AB-26, TC-AB-27 (AB20): **pass** (`src/features/team/adminBooths.test.tsx`, `src/design/sheetSize.test.ts`, written first; both failed before the code). Also measured on the web build at 320×568, 360×640 (+ warning), 390×844, 430×932, 1100×680: no sheet scrolling, Save in view. TC-AB-25 now uses a stub summary (the real one left a chart timer running that broke other suites at random). App 401/401; tsc clean.
