# Test cases: schedule-date-remind

| TC-ID | REQ | Steps | Expected | Type |
|---|---|---|---|---|
| TC-SD-1 | S1 | canPick around today and today + 62 days | only days in range can be picked | unit |
| TC-SD-2 | S2 | reminderAt for 15 min / 1 h / 1 day, and none | start minus the gap, India time; null for none | unit |
| TC-SD-3 | S2 | reminder time already passed | flagged; saved with remindMin 0 | unit |
| TC-SD-4 | S1/S2 | open the schedule form on the phone | calendar sheet, greyed days, reminder line | manual |

Result 2026-12-04: TC-SD-1..3 pass; app 246/246, tsc and eslint clean. TC-SD-4 to check on the phone after the OTA.
