# Test cases: website menus, house buttons, task notices, India time (spec docs/specs/web-house-task-ist.md)

| TC-ID | REQ-ID | Steps | Expected | Type |
|---|---|---|---|---|
| TC-W-1 | W1 | `webNav('admin', …)` with all data. | Phone tabs + every side-menu item, same order, nothing twice. | unit |
| TC-W-1b | W1 | Tasks / Map off, no blocks / areas, no polling day. | Those items hidden. | unit |
| TC-W-2 | W2 | `webNav('volunteer', …)`. | Home, Voters, Tasks, Issues, Surnames, Poll, Call list, Me, Language. | unit |
| TC-W-3 | W1, W2 | Layout sources. | Both build the website menu from `webNav`. | unit |
| TC-H-1 | H1 | Volunteer Home source + texts. | No Go to a house / Open last house / tip card; tip and spoken help don't mention them. | unit |
| TC-TN-1 | T1 | Admin creates a drive for booth 113. | Booth-113 volunteer gets a `task_new` notice (url /tasks) and a push; booth-101 volunteer gets nothing. | api |
| TC-TN-2 | T1 | That volunteer's GET /tasks. | Includes the new drive. | api |
| TC-T-2 | T2 | Tasks screen, Bell, volunteer layout sources. | Reload on focus, on a new notice, on app return. | unit |
| TC-IST-1 | Z1 | Core and state pool connections. | `TimeZone` = Asia/Kolkata. | api |
| TC-IST-2 | Z1 | `istToday` at 23:59 and 00:01 IST. | Day changes at midnight IST. | unit (server) |
| TC-WHT-M | all | Website wide: every menu item opens; phone: create a task → volunteer phone notified, Tasks shows it. | As expected. | manual |

## Results (2026-12-05)
- TC-W-1 … TC-W-3, TC-H-1, TC-T-2: **pass** (`src/features/shell/menu.test.ts`); TC-TN-1, TC-TN-2, TC-IST-1, TC-IST-2: **pass** (`backend-v2/test/99zzzzzzzzzzzzzzzzzzzz-task-notice-ist.test.ts`).
  Older test TC-MT-24 updated to the new tip text. Server 397/397, app 295/295; tsc clean.
- Production check: API database connections report `+05:30` (Asia/Kolkata).
- TC-WHT-M (manual): **pending**.
