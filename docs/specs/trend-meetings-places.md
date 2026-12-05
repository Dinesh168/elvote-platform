# Trend places, meetings summary, house voter %, map meetings  (REQ A1–A8, P1, B1–B6) · status: built

Owner request 2026-12-04, confirmed after restatement ("confirm").

## Goal
Admins see meetings per place, pick any place (zone / block / area / booth) in Trend, see how many voters live in each
house-size band, and see on the map which booths had the fewest completed meetings. "Village" disappears from the app
and "Area" means one thing everywhere — without changing or losing any stored data.

## Users & entry points
Admin (and super-admin inside a team): Dashboard, Trend tab, Map, Meetings & Events. Volunteers: only see the word
"Area" where "Village" was.

## Requirements

### P1 One "Area" (no data change)
- The **area of a booth** = `booths.area` (+ `area_local`) when the assembly has 2 or more different non-empty areas;
  otherwise `booths.locality` (+ `locality_local`, the village from the roll). Decided per assembly by the server
  (`areaSource`). PB 50 / PB 3 unchanged (area = locality there); UP 361 gets its 151 village names.
- Used by: dashboard / booth-stats `area` and `?area=`, Trend Area, meeting place Area.
- No column is dropped, no row changed. `past_booth_results.village`, `booths.locality`, `team_events.village` stay.
- UI word "Village" → "Area" on volunteer booth lists and the join booth picker (same text, new label). Super-admin
  "View by" no longer offers Village (a saved `village` value is treated as Area).
- AC: Given an assembly whose `booths.area` has one value for all booths, When booth-stats is read, Then `area` = locality.

### A1 Dashboard meetings card
- Card "Meetings" with **Scheduled** (end time not passed), **Completed** (end time passed — automatic) and
  **Cancelled** (cancelled by an admin) for the dashboard's selected place. All dates, no switch.
- Place rule: whole assembly = all team meetings. A zone / block / area = meetings set for that place + meetings set
  for a booth inside it. A booth = meetings set for that booth.
- Tap a count → list of those meetings (title, date/time, place, contact).
- Edge: none → card shows 0 / 0 / 0 with "No meetings yet" and the Schedule button.

### A2 Cancel keeps the meeting
- Cancel (existing, admin only, upcoming only) keeps the row (`deleted_at` = cancelled time); it disappears from the
  calendar but is counted and listed under Cancelled.

### A3 Schedule form
Order: **Where** (Assembly / Zone / Block / Area / Booth — choices without data hidden) → **Which one** (searchable;
booths "23 · name") → **Type** (drop-down) → **Title** → **Date** → **Start / End time** → **Point of contact** (name,
mobile) → **Save**. Village is not offered. Saved village meetings still show ("at <village>").

### A4 Tab name
"Map & Trend" → **Trend** (en "Trend", hi "रुझान", pa "ਰੁਝਾਨ").

### A5 Trend place drop-downs
- Top of the Trend tab: drop-down 1 = Whole assembly (default) / Zone / Block / Area / Booth (only those with data;
  Area only with ≥ 2 areas). Drop-down 2 (searchable) = the zones / blocks / areas / booths. The page updates in place.
- The Zone/booth | Village switch is removed. Rows below still open the booth trend; Back returns.
- Old `level=village` keeps answering (older app versions).

### A6 Booth number + polling station name in Trend
- Booth rows and the booth trend title read "23 · <polling station name>" from `booths.name` (not the results file).

### A7 Houses by size with voter %
- Each band: houses, voters in those houses, and voters ÷ all voters of the selected place (whole number %), e.g.
  "2 houses · 24 voters · 24%". Bands sum to all voters → percents sum to ~100%.
- Shown wherever the bands are shown (dashboard, place pages, booth page).

### A8 Map "Meetings" mode
- New colour mode next to Volunteers. Per booth: completed meetings set **for that booth**. Top = highest booth.
  Green: count ≥ 70% of top; orange: 50–70% of top; red: under 50% of top (incl. 0). Legend shows "Top: N".
  If top = 0 → all grey "No completed meetings yet".

### B1 `GET /v1/m/:mid/events/summary?zone|block|area|booth&list=scheduled|completed|cancelled`
→ `{ scheduled, completed, cancelled, items? }` (items only with `list`, max 200, newest first). Admin only.

### B2 Event places block / area
- Migration state/018: `team_events.block`, `team_events.area`; `place_level` also allows `block`, `area`.
  Existing rows untouched.
- Volunteers see block / area meetings when one of their booths is inside.

### B3 `/trend` levels `block`, `area`; `places` lists at assembly level `{ zones, blocks, areas, booths }`
(only places with results); booth names from `booths`.

### B4 stats_booth `house_voters_xl/l/m/s` (migration state/019, all booths marked for recount)
### B5 `/map` booth gets `meetingsDone`.
### B6 `/booth-stats` + `/dashboard` use the area source (P1).

## Data / API changes
- state/018_event_places.sql, state/019_house_voters.sql (additive; 019 marks stats dirty).
- API: B1, B3, B5, B6, event place schema `block`/`area`.

## Non-functional
- Security: every query scoped by party (RLS `inParty`) and team (`party_ac_id`); summary admin-only; place values bound.
- Performance: summary = one indexed query on `team_events (party_ac_id, …)`; areaSource cached 5 min per state+AC.
- Offline: summary read-only, cached by react-query; schedule still needs network (existing).
- a11y: drop-downs labelled, counts have labels, colour + word in map legend.
- i18n: en / hi / pa keys, parity tested.
- Privacy: no voter rows; contact name/mobile only to admins (existing).

## Out of scope
Marking meetings done/missed manually; uploading UP 361 areas (owner may upload later — the area source then switches).
