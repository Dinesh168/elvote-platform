# Test cases: volunteer summary (spec docs/specs/volunteer-summary.md)

| TC-ID | REQ-ID | Steps | Expected | Type |
|---|---|---|---|---|
| TC-VS-1 | B1, A1 | New approved volunteer (booth 113) saves 3 changes today: group Ours, group Swing, a phone number. Admin GETs `/team/:ms/summary?range=today`. | 200; `work.voters` 3, `our` 1, `target` 1, `phones` 1, `houses` ≥ 1, `lastActiveAt` set; `daily` has 14 days, last = 3; `boothCoverage` has booth 113 with met 3 and total > 0. | api |
| TC-VS-2 | A2 | Add one event dated 3 days ago for another voter. Compare `today`, `7d`, `all`. | voters: today 3, 7d 4, all 4. | api |
| TC-VS-3 | A2 | Add an `undo` event today for another voter. | Not counted (today stays 3). | api |
| TC-VS-4 | B1 | Volunteer calls the endpoint; admin of another team calls it with this membership id. | 403 for the volunteer; 404 for the other team. | api |
| TC-VS-5 | B1 | Unknown membership id; a pending membership of this team. | 404 both. | api |
| TC-VS-6 | A4 | Second new volunteer saves 1 change today. Range `today`. | First volunteer's position < second's; `of` = approved volunteers in the team; the admin's own summary has `rank: null`. | api |
| TC-VS-7 | A3 | Admin creates a drive for booth 113 (today–7 days). | `tasks.items` has it; `target` = segment voters in booth 113; `done` = those the volunteer contacted; `pct` = done/target. | api |
| TC-VS-8 | A5 | Fresh volunteer; then a poll mark by them. | `pollDay` null before; `marked` 1 after. | api |
| TC-VS-9 | A1 | Volunteer reports an issue. | `issues.open` 1. | api |
| TC-VS-10 | B1 (privacy) | Inspect the JSON. | Contains no contacted voter's name or EPIC. | api |
| TC-VS-11 | A1 | Render the sheet for a volunteer with a mobile. | Shows name, "Call" button with label "Call <name>", "Voters met" with the count. | ui (unit) |
| TC-VS-12 | A1 | Volunteer without a mobile. | No Call button. | ui (unit) |
| TC-VS-13 | A2 | Tap "Today" in the range control. | The API is asked for `range=today`. | ui (unit) |
| TC-VS-14 | A1 | No work in the period. | "No work yet in this period". | ui (unit) |
| TC-VS-15 | A3 | Task helpers: ended, not started, days left; pct with 0 target. | Correct key/days; pct 0 when target 0. | unit |
| TC-VS-16 | A1 | Team → Approved → tap a row (phone, web phone width, web wide). | Summary sheet opens; Done returns to the list. Row phone button dials directly. Pending row → Review. | manual |
| TC-VS-17 | A1 | Booth page → Volunteers here → tap the name; Reports → Volunteer work → tap a volunteer. | Same summary opens. Booth page Call button still dials. | manual |
| TC-VS-18 | NFR a11y / i18n | Hindi and Punjabi; 130 % font. | All text translated; nothing cut off. | manual |
| TC-VS-19 | NFR offline | Open a summary, go offline, reopen it; open another person's. | First shows cached data; second shows the offline state with Retry. | manual |

## Results (2026-12-05)

- TC-VS-1 … TC-VS-10: **pass** (`backend-v2/test/99zzzzzzzzzzzzzzz-volunteer-summary.test.ts`); full backend suite 382/382 pass.
- TC-VS-11 … TC-VS-15: **pass** (`src/features/team/VolunteerSummary.test.tsx`, `summaryLogic.test.ts`); full app suite 274/274 pass; `tsc` and eslint clean.
- Local API check (AC 66 sample data, range `all`, busiest volunteer): 200 in 205 ms; unknown id → 404.
- TC-VS-16 … TC-VS-19 (manual on web / Android, Hindi / Punjabi, 130 % font, offline): **not yet done** (browser automation was unavailable). Needed before shipping.
