# Schedule form: calendar date + clear reminder  (REQ S1, S2) · status: built

Owner 2026-12-04: "reminder on schedule make it proper and pick date - give calendar and pick date kind - current one not feasible". Confirmed with defaults ("done- once deploy then tell me").

## S1 Date from a month calendar
- The Date field opens a month calendar (Monday first, India days). Today is circled, the chosen day is filled.
- Days before today and more than 62 days ahead are greyed out and cannot be tapped. ‹ › move months within that range.
- Editing an older meeting keeps its own day selectable.

## S2 Reminder drop-down
- Drop-down: No reminder / 15 min / 1 hour / 1 day before (same 4 options as before).
- Below it: "Reminder at {time}, {day}". If that time has already passed, a red line says no reminder will be sent, and the meeting is saved with remindMin = 0.
- Time drop-downs unchanged.

## Non-functional
- App only, no API change. Buttons ≥ 48 px, day buttons have spoken labels; en/hi/pa strings.
