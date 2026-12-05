# Website = phone menus, no house buttons, task notices, India time  (REQ W1–W2, H1, T1–T2, Z1–Z2) · status: built (manual check pending)

Owner requests 2026-12-05; owner "confirm" (defaults). Later the same day: "no button like Go to house or person to mark" → the tip card is removed from Home too.

## W1 / W2 Website shows the same options as the phone

- One list (`src/features/shell/menu.ts`): the phone side menu and the website's left menu (`webNav`) are built from it.
- Admin website: phone tabs (Dashboard, Reports, Map) + every side-menu item in the same order (Needs you today, Search voter, Zones / Blocks / Areas / Booths, Team, Tasks, Issues, Meetings & events, Win plan, Trend, Surnames, Polling day (when set), Poll, Vote trace, Settings); Overview first for admins of several assemblies.
- Volunteer website: Home, Voters, Tasks, Issues, Surnames, Poll, Call list, Me, Language. Switched-off features and missing block / area data are hidden on both.

## H1 Volunteer Home: no house buttons, no tip card

- Removed: "Go to a house", "Open last house: N" and the picture-tip card at the top. Houses open from the Houses tiles and Voters. Spoken help no longer mentions the blue button.

## T1 New task → volunteers notified

- Creating a drive sends a `task_new` notice (in-app + phone / browser push, each person's language: "🚩 New task · Women outreach · until 12 Dec"; tap → /tasks) to approved, not paused volunteers of the drive's booths (all booths for "whole assembly", the booths of the chosen zones, or the chosen booths). Not limited by the 12-hour message rule. Only new tasks (decision 1).

## T2 Tasks list stays fresh

- Volunteer Tasks reloads when opened; a rise in the 🔔 count reloads tasks; coming back to the app reloads tasks and the 🔔 count. Task status uses India's date.

## Z1 / Z2 India time on the server

- Every API database connection uses `timezone=Asia/Kolkata` (current_date, ::date, to_char switch at midnight IST); JS "today" on the server uses `istToday()` (drive status, plan validity). The droplet clock and the old v1 app are unchanged. Fixes BUG-118.

## Non-functional

- No schema change. Push carries only the task name and end date. Text in en / hi / pa.
