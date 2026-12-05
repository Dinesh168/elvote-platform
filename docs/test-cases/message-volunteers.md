# Test cases: message-volunteers

| TC-ID | REQ | Steps | Expected | Type |
|---|---|---|---|---|
| TC-MV-1 | W1/W2/W5 | recipients for whole assembly / several blocks / zones / booths / volunteers, with and without quiet only | right volunteers | unit |
| TC-MV-2 | W4 | initialChoice from team / quiet / booth / block / zone / area page | right Send to, choices, quiet tick | unit |
| TC-MV-3 | M2 | place booths for zone / block / area / booth | the booths of that place | unit |
| TC-MV-4 | M5 | why disabled | "choose volunteers" / "write a message" / "limit reached" / none | unit |
| TC-MV-5 | M4 | send booth_needs_you / call_me template | stored in volunteer's language; call_me has admin name | api |
| TC-MV-6 | M6 | send twice to the same volunteer within 12 h | second → 429 remind_limit; preview shows skipped 1 | api |
| TC-MV-7 | M6 | two volunteers, one messaged in 12 h | sent 1, skipped [that name] | api |
| TC-MV-8 | M1 | strings en/hi/pa | every new key present | unit |
| TC-MV-9 | M1–M5 | open from Team, Quiet, a booth page on the phone | right ticks, send works | manual |

Result 2026-12-04: TC-MV-1..8 pass (src/features/messages/logic.test.ts; backend-v2/test/99zzzzzzzzzzzzz-message-volunteers.test.ts, 3 tests). Notifications tests updated for the 12-hour rule. Full suites: server 363/363, app 263/263; tsc and eslint clean. TC-MV-9 to check on the phone.

Revision 2026-12-04 (drop-downs with checkboxes): TC-MV-1..4, 8 pass (src/features/messages/logic.test.ts); app 264/264, tsc + eslint clean. No server change (server 363/363 from the previous run).
