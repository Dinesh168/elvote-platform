# Test cases: phones-meetings-search

| TC-ID | REQ | Steps | Expected | Type |
|---|---|---|---|---|
| TC-PH-1 | A1 | Dashboard metrics, Phones group | Our, Swing and Opposition with mobile; values from targetMobile / oppMobile | unit |
| TC-PH-2 | A1 | Volunteer Home counts | targetWithPhone / oppWithPhone count group + mobile | unit |
| TC-MP-3 | A2 | 1 upcoming, 1 cancelled, 1 deleted booth meeting at 112; /map | meetingsNext rises by 1 only | api |
| TC-MP-2 | A2 | colour vs top (shared with trend-meetings-places) | ≥70% green, 50–70% orange, else red; top 0 grey | unit |
| TC-DL-1 | A3 | delete a completed meeting (`?hard=1`) | Completed −1, not listed, row kept with removed_at / removed_by | api |
| TC-DL-2 | A3 | cancel then delete | Cancelled −1; deleting again → 404 | api |
| TC-DL-3 | A3 | delete an upcoming meeting | gone from the calendar | api |
| TC-DL-4 | A3 | volunteer deletes | 403 | api |
| TC-UI-4 | A3/A4 | strings | card "Meetings & Events"; delete + Did you mean in en/hi/pa | unit |
| TC-VM-1 | A5 | volunteer GET /events | `{ events: [], canEdit: false }`; admin still sees them | api |
| TC-VM-2 | A5 | volunteer side menu | no Meetings & Events row | ui |
| TC-EV-5 / 9-10 / TR EV-2 | A5 | old tests updated | volunteers see none; reminders to admins only | api |
| TC-IV-1 | A6 | admin + volunteer issue in booth 112 | volunteer list / counts / open exclude the admin's; admin sees both | api |
| TC-IB-3/5, TC-IS-9 | A6 | old tests updated | admin issue → 404 for volunteers; volunteer issues still work | api |
| TC-HS-V | A7 | volunteer Home | Houses by size tiles with voters + % (same rule as admin, TC-HP-1) | manual |
| TC-SR-1 | A8 | server `q=` word start | word-start names before contains | api |
| TC-SR-2 | A8 | server `q=` and `name=` with a doubled letter | voters with that first name come back, all `close: true` (best 20) | api |
| TC-SR-9 | A8 | server `name=` word start | ranked before contains | api |
| TC-SR-3..8 | A8 | `src/lib/search.ts` | variants fold; rank order; numbers from start; 1/2 slips; close only when < 3 match | unit |
| TC-SR-10 | A8 | phone voter list | word start + variants match; slips listed after matches | unit |

Result 2026-12-04: all TCs above pass. Full suites: server 344/344, app 244/244; tsc clean; eslint 0 errors. TC-HS-V checked in code only (no screenshot).
