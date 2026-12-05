# Test cases: trend-meetings-places

| TC-ID | REQ | Steps | Expected | Type |
|---|---|---|---|---|
| TC-TP-1 | P1 | AC whose booths.area has 1 value; read booth-stats | `area` = locality for every booth | api |
| TC-TP-2 | P1 | AC with ≥2 areas | `area` = booths.area; `?area=X` returns those booths | api |
| TC-TP-3 | P1 | Read booths/locality/area/past results before and after the suite | unchanged (no data write) | api |
| TC-MS-1 | B1/A1 | 1 future, 1 past, 1 cancelled meeting; summary | scheduled 1, completed 1, cancelled 1 | api |
| TC-MS-2 | B1/A1 | booth meeting in zone Z; summary?zone=Z and ?booth=other | counted in Z, not in other booth | api |
| TC-MS-3 | B1 | `list=cancelled` | items = the cancelled meeting only | api |
| TC-MS-4 | B1 | volunteer calls summary | 403 | api |
| TC-EV-1 | B2/A3 | create block and area meetings | saved with block / area; unknown block → 404 | api |
| TC-EV-2 | B2 | volunteer of a booth inside the block lists events | sees the block meeting; volunteer elsewhere does not | api |
| TC-TR-1 | B3/A5 | trend level=block&key=B | parts = booths of block B | api |
| TC-TR-2 | B3/A6 | trend level=booth | name = booths.name; children names "N · name" | api |
| TC-TR-3 | B3 | assembly level | `places` has zones/blocks/areas/booths | api |
| TC-TR-4 | A5 | old level=village | still 200 | api |
| TC-HV-1 | B4/A7 | recompute booth | house_voters_* sum = total; API returns housesVotersXl… | api |
| TC-MP-1 | B5/A8 | completed booth meeting | map booth meetingsDone = 1 | api |
| TC-MP-2 | A8 | colour of counts vs top (10 → 7 green, 6 orange, 4 red, 0 red; top 0 grey) | as listed | unit |
| TC-HP-1 | A7 | band % of voters | 24 of 100 → 24% | unit |
| TC-UI-1 | A4 | i18n trend.title | "Trend" en, hi, pa present | unit |
| TC-UI-2 | A5 | trend place options | only levels with data; Area needs ≥2 | unit |
| TC-UI-3 | P1 | i18n has no visible "Village" word in en | none | unit |

Result 2026-12-04: all TCs above pass (server test/99zzzzzzzzzz-trend-meetings.test.ts 14/14; app src/features/trend/trendMeetings.test.ts). Full server run: 332/334; the 2 failures (TC-SA-7, TC-BK-1) were old tests that needed the new area rule. After updating them, only the 3 affected files were rerun (50/50). The full server suite has NOT been rerun since. App: 232 pass; the sideMenu label test was fixed and rerun on its own (5/5). tsc clean, eslint 0 errors.
