# Test cases: December 6 fixes (spec docs/specs/dec06-fixes.md)

| TC-ID | REQ | Steps | Expected | Type | Result |
|---|---|---|---|---|---|
| TC-I6-1 | I6 | Create a whole-assembly task of each kind; compare targeted with the dashboard totals | first_time = firstTime (18–22), women = female, young, senior, target, our, migrated = moved | api | ✅ |
| TC-I11-1 | I11 | booth-stats volIds per booth | ids = count; distinct people ≤ booth links | api | ✅ |
| TC-I11-2 | I11 | sumStats over booths sharing a volunteer | each person once | unit | ✅ |
| TC-I11-3 | I11 | Team page | Approved (N) and "N volunteers" | unit | ✅ |
| TC-I8-1 | I8 | goBackOr with / without a previous page | goes back / uses fallback | unit | ✅ |
| TC-I8-2 | I8 | Opened from a page vs from the bottom bar | Back shown / not shown | unit | ✅ |
| TC-I8-3 | I8 | No page skips the history Back; four pages have ArrivedBack | none left | unit | ✅ |
| TC-I1-1 | I1 | byBooth sums; zone task only its zone | sums = task total | api | ✅ |
| TC-I1-2..4 | I1 | Levels per task kind; drill sums; page uses drill-down | as spec | unit | ✅ |
| TC-I5-1..2 | I5 | Reports in side menu once, follows switch; not in bottom bar | as spec | unit | ✅ |
| TC-I3-1 | I3 | Search by 10-digit / +91 number; short number 422; volunteer 403 | found / refused | api | ✅ |
| TC-I3-2 | I3 | Search page offers Mobile to admins only | as spec | unit | ✅ |
| TC-I2-1 | I2 | Volunteer finds another booth's voter by EPIC | view only, no group / phone / vote | api | ✅ |
| TC-I2-2 | I2 | Volunteer menu has Search voter (switch) | shown / hidden | unit | ✅ |
| TC-I9-1 | I9 | Team-added number → phoneAdded; booth-stats phonesAdded | counts match | api | ✅ |
| TC-I9-2 | I9 | Filter, volunteer tile, admin tile | only team-added numbers | unit | ✅ |
| TC-I4-1..2 | I4 | One booth → Maps; several → pick; none → disabled; on Home + Polling day | as spec | unit | ✅ |
| TC-I10-1 | I10 | Overview contacted / voters; trend rows oursVotes | present and consistent | api | ✅ |
| TC-I10-2 | I10 | Each %-only spot shows the count | as spec | unit | ✅ |
| TC-I7-1 | I7 | Local end-to-end polling-day run (37 checks) | all pass | api (validation) | ✅ |
| TC-I-manual | all | Owner tries each item on the phone and website | as described | manual | pending owner |
| TC-I11-3b | I11b | Team approved list | "6 volunteers" and "1 admin" groups; chips count volunteers | unit | ✅ |
| TC-I1-4b | I1b | Tap a task | opens /admin/task (no sheet) | unit | ✅ |
| TC-I1-5 | I1b | See by / Only in / Order | options per level; booths in any picked place; sorted | unit | ✅ |
