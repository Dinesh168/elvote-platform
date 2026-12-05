# Test cases: dashboard, meetings, menus and wording (spec docs/specs/dash-menu-text.md)

| TC-ID | REQ-ID | Steps | Expected | Type |
|---|---|---|---|---|
| TC-DM-1 | D1 | Render `GroupBar` with 12,34,567 voters. | Heading shows "12,34,567" and "voters"; every group label and count is shown; rows are buttons. | ui (unit) |
| TC-DM-2 | M1 | `meetingLevels` with 3 areas, no edit; with 1 area; editing a zone meeting. | ['area','booth']; ['booth']; ['zone','area','booth']. | unit |
| TC-DM-3 | D2 | `matchBooth` with `vol: 'with' | 'none'` and `str: 'S' | 'M' | 'W'`. | Only matching booths pass. | unit |
| TC-DM-4 | D2 | `boothTiles` over 5 booths. | With + none = 5; S + M + W = 5. | unit |
| TC-DM-5 | D2 | GET `/booth-stats` (admin). | Every booth has `strength` in S / M / W. | api |
| TC-DM-6 | T1 | Scan en / hi / pa. | No value contains Swing / स्विंग / ਸਵਿੰਗ except the election-results keys. `groups.target` = Target / टारगेट / ਟਾਰਗੇਟ. | unit |
| TC-DM-7 | D3 | `DASH_GROUPS`. | Has no 'living'. | unit |
| TC-DM-8 | S1 | Admin side menu. | No Zone setup, Team QR or Banner rows; Trace and Settings present. | ui (unit) |
| TC-DM-9 | S1 | Settings item list (`settingsRows`). | No Polling day, Poll, Trend, Win plan or Trace; has zones, banner, team code. | unit |
| TC-DM-10 | all | Web phone width, Hindi / Punjabi, 130 % font. | Bar readable; tiles open filtered lists; meeting form; menus. | manual |

## Results (2026-12-05)
- TC-DM-1 … TC-DM-9: **pass** (`src/features/dash/dashMenuText.test.ts`, `src/design/components/GroupBar.test.tsx`, `src/features/shell/sideMenu.test.tsx`, `backend-v2/test/99zzzzzzzzzzzzzzzzz-booth-strength.test.ts`).
  Older tests updated as decided: TC-AF-U4 (Zone setup now in Settings), TC-ER-UI2 (button now "Target"). App 283/283; tsc clean, eslint no new problems.
- TC-DM-10 (manual screens): **not yet done**.
