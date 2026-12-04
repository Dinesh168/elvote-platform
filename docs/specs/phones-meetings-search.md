# Phones groups, map scheduled meetings, delete meetings, volunteer visibility, smart search  (REQ A1–A8) · status: built, deployed 2026-12-04

Owner request 2026-12-04, confirmed after restatement ("confirm", all proposed defaults).

## Goal
More phone groups, scheduled meetings on the map, admins can delete meetings, volunteers stop seeing admin-only
items (meetings, admin-reported issues), volunteers see houses by size, and every search box finds what people mean
(word starts, numbers, spelling slips).

## Users & entry points
Admin: Dashboard / place pages, Map, Meetings & Events, Issues. Volunteer: Home, Issues, every search box.

## Requirements

### A1 Phones: Swing and Opposition with mobile
- Phones group adds "Swing, with mobile" (`targetMobile`) and "Opposition, with mobile" (`oppMobile`) next to
  "Our, with mobile": admin dashboard, zone/block/area/booth pages, volunteer Home. Tap → voter list (group + with mobile).
- AC: Given a place with 3 swing voters with mobile, When the dashboard loads, Then the tile shows 3.

### A2 Map Meetings: Completed | Scheduled
- In Meetings mode a switch Completed | Scheduled. Scheduled = booth meetings not cancelled/deleted whose end time has
  not passed. Same colours vs the top booth (≥70% green, 50–70% orange, <50% red, top 0 → grey).
- `/map` booth gets `meetingsNext` beside `meetingsDone`.

### A3 Delete a meeting or event
- Admin only, any meeting (past, upcoming, cancelled). Confirm "Delete this meeting?". Deleted meetings disappear from
  calendar, lists, summary counts and the map. Kept on the server (`team_events.removed_at`, `removed_by`) + audit row.
- `DELETE /v1/m/:mid/events/:id?hard=1` → `{ ok: true }` (404 when already deleted). (`DELETE` without `hard` stays Cancel.)
- Where: calendar meeting sheet (Delete under Edit / Cancel) and the Meetings & Events list (tap a meeting → Cancel / Delete).

### A4 Card title
"Meetings" → "Meetings & Events" (en / hi / pa) on the dashboard card.

### A5 Volunteers see no meetings
- `GET /events` for a volunteer → `{ events: [], canEdit: false }`; summary stays admin-only; no reminder pushes to
  volunteers (admins still get them). App: volunteer Calendar entry and Home "Today" meetings removed.

### A6 Issues reported by an admin are hidden from volunteers
- Volunteers list / open / count only issues with `created_role = 'volunteer'` in their booths. Admins see all.
  A volunteer opening an admin issue id → 404. No data change.

### A7 Houses by size on volunteer Home
- Tile group as on the admin dashboard (houses, voters, % of the volunteer's voters) from the volunteer's booth voters.
  Tap → houses list of that band.

### A8 Smart search (one rule)
Shared function `searchRank(query, fields)` (app) used by every search box:
1. Normalise: lower case; drop spaces, dots, dashes; aa→a, ee→i, oo→u, w→v, ph→f, sh→s, z→j, kh→k, double letters → one.
2. Words: fields split on space , / - ( ); a word that starts with the query matches ("am" → "Plata, Amister").
3. Numbers: booth / house number starts with the digits.
4. Order: exact → whole name starts with → a word starts with → contains.
5. No (or < 3) matches → closest names by edit distance on the word prefix (1 slip for 4–6 letters, 2 for 7+), shown
   after a "Did you mean" line.
- Places, volunteers, surnames, houses, Select drop-downs: on the phone (offline). The "Did you mean" line shows in
  drop-downs, the voter list and the admin Search screen; other lists add close spellings at the end.
- Queries of 1–2 letters are matched as typed (no folding), so "zz" does not turn into "j".
- Voter names (server `/search`): `name / name_local / relative ILIKE 'q%' OR '% q%'` (word start) first, then contains;
  when fewer than 5 rows, add English `name` close matches via pg_trgm `word_similarity` (existing `voters_name_trgm`).
  Regional-script close match is out of scope (needs a new index, separate step).

## Data / API changes
- state/020_event_removed.sql: `team_events.removed_at timestamptz`, `removed_by uuid` (additive).
- `DELETE /events/:id?hard=1`; `/map` `meetingsNext`; `/events` empty for volunteers; issues volunteer filter; search ranking.

## Non-functional
- Security: delete admin-only + audit; volunteers cannot read admin issues / meetings (server-side, not only UI).
- Performance: client search O(n) over ≤ 2,000 items; server close-match only on few results, LIMIT 100, indexed.
- Offline: client search works offline. a11y: delete has a label + confirm; "Did you mean" is text. i18n: en/hi/pa.
- Privacy: no new voter data leaves the server.

## Out of scope
Regional-script fuzzy index; per-meeting "show to volunteers" switch; hard erase of meetings.
