# Volunteer summary  (REQ A1–A5, B1) · status: built (manual checks TC-VS-16..19 pending)

Owner request 2026-12-05: "in admin, when I click a volunteer it gives the option to call; I want to know what he has done — a summary: performance, task completion, etc." Owner confirmed the intake (all defaults) the same day. Rule from the owner: **no existing function or UI is removed** without asking.

## Goal

An admin can see, in one place, what a volunteer has done (field work, tasks, issues, polling day, reliability) and still call them in one tap.

## Users & entry points

- Admins (and the super-admin acting as a team admin). Volunteers do **not** see this (decision 5).
- Entry points (decision 6):
  1. **Team** tab → Approved → tap a person (list and wide table).
  2. Booth / place page → "Volunteers here" card → tap the volunteer's name.
  3. Reports → Volunteer work → tap a volunteer (it used to open the Team tab).
- Pending tab: unchanged (tap = Review). Rejected tab: unchanged (decision 7).

## Requirements

### A1 Volunteer summary sheet

- Behaviour: tapping an approved person opens a full-height sheet (the app's standard `Sheet`, scrolls; Done closes it). The sheet is not a new route, so Back/Done always returns to the list it was opened from.
  - Header: name (sheet title); footer `+91 mobile · Booth 45, 46`.
  - First row: **Call** button (green, phone icon + "Call") when the person has a mobile. A "Disabled" note when the person is paused.
  - Then the sections below. Every number is plain text with a word next to it (no colour-only meaning).
- Calling stays one tap (decision 1): on the Team list each approved row gets a phone button ("Call") next to the existing Disable/Enable button; in the wide table a "Call" column. On the booth page the existing Call button stays.
- Acceptance criteria:
  - Given an approved volunteer with a mobile, when the admin taps the row, then the summary sheet opens and shows a Call button; tapping it opens the dialler with that number.
  - Given the same list, when the admin taps the row's phone button, then the dialler opens directly (no sheet).
  - Given a pending person, when tapped, then Review opens (as before).
- Edge cases: no mobile → no Call button anywhere; offline → the sheet shows the last loaded summary if cached, otherwise the standard "No internet / Retry" state; volunteer with no activity → every count 0 and the line "No work yet in this period"; very long names wrap; 130 % font.

### A2 Time range

- Behaviour: a segmented control **Today · 7 days · 30 days · All**, default **7 days** (decision 2). It changes: field-work counts, booth coverage, issues and ranking.
  - Fixed spans, labelled as such: the 14-day chart ("Last 14 days"), tasks (each drive's own dates), polling day (latest election), reliability.
- Acceptance: Given a volunteer who met 3 voters today and 10 in the last 7 days, when the range is Today then "Voters met 3"; when 7 days then "Voters met 10".
- "Today" and day buckets are **IST** (Asia/Kolkata).

### Field work (part of A1/A2)

- Voters met (distinct voters with at least one saved change by this person; undo entries do not count).
- Houses covered (distinct booth + house number of those voters).
- Marked Ours / Swing / Opposition (distinct voters whose change set that group), each with its group colour **and** word.
- Phone numbers added; Moved / Died / Not found (residence); Needs help.
- Last active ("Last saved a change 2 h ago"); "Never" when none.
- Last 14 days: a column chart of voters met per IST day.
- Booth coverage: for each of the person's booths, "met in this period / voters in the booth" with a bar and %.

### A3 Task completion

- Behaviour: drives this person would see on their own Tasks list (same rules as the volunteer `/tasks`: drive not deleted, ended at most 30 days ago, scope booths ∩ the person's booths, "selected" drives only when assigned).
  - For each: name, "done / target", %, and "5 days left" / "Starts 12 Dec" / "Ended".
  - **target** = voters matching the drive's segment in those booths; **done** = of those, voters **this person** contacted between the drive's start and end dates.
  - Overall: "Tasks: 40 % done" = sum(done) / sum(target).
- Acceptance: Given a drive for booth 112 targeting 50 voters, when the volunteer contacted 20 of them within the drive dates, then the row shows "20 / 50 · 40 %".
- Edge: no drives → "No tasks for this volunteer"; tasks feature off for the team → section hidden.

### A4 Ranking

- Behaviour: "3rd of 25 this week" = position among the team's approved volunteers by voters met in the chosen range (ties share a position; people with 0 included). Shown only for volunteers (not admins).
- Acceptance: Given three volunteers with 10, 5 and 5 voters met, then they rank 1st, 2nd, 2nd of 3.

### A5 Polling day

- Behaviour: shown only when the person has polling-day data for the latest election: votes marked (not undone), times left the booth, "still away" alerts, location turned off.
- Acceptance: Given a volunteer who marked 12 voters as voted, then "Votes marked 12" shows; given none and no presence events, the section is hidden.

### Issues and reliability (part of A1)

- Issues reported in the range: open · in progress · fixed.
- Reliability: last sync and unsent changes (as on the list today), last time the team messaged or reminded them, the date they joined.

### B1 Summary endpoint

- `GET /v1/m/:mid/team/:membershipId/summary?range=today|7d|30d|all` (default `7d`).
- Admin of this team only (`requireMembership(..., 'admin')`). The membership must belong to the same team (`party_constituency_id`) and be approved; otherwise 404 `not_found`. A volunteer calling it gets 403.
- Returns counts and dates only: **no voter names, EPIC or phone numbers of voters** (decision 4). The volunteer's own name and mobile are returned (the admin already sees them on the list).
- Response shape: see `docs/API.md`.

## Data / API changes

- New endpoint (B1), read-only. No change to existing endpoints.
- New state-DB index `contact_events (party_id, ac_no, user_id, at)` (migration `state/021_contact_user_idx.sql`), so per-person counts stay fast at 15M voters. It also speeds up the existing Team list counts. No tables, columns or data change.
- Client: `adminApi.volunteerSummary`, new `VolunteerSummarySheet` (feature `src/features/team/`), Team list row/table changes, booth-page and Reports entry points, i18n keys `vsum.*` in en, hi, pa.

## Non-functional requirements (elvote-production)

- **Security / tenancy:** admin-only; scoped by the caller's team from the session (never from the body); the membership is checked against the caller's `party_constituency_id`; all SQL uses bound parameters; RLS (`inParty`) applies to state tables.
- **Privacy (DPDP):** counts only, no voter-level data; nothing logged beyond the standard request line (the path holds only ids).
- **Performance:** one request per sheet; each query is bounded by `party_id, ac_no, user_id` (+ `at` for ranges) on the new index; ranking uses one grouped query over the team's members. Target p95 < 300 ms for a volunteer with 50k events. React-query caches per `(membership, range)` for 60 s.
- **Offline:** read-only; cached result shown when offline, otherwise the standard offline state with Retry. Nothing is queued.
- **a11y:** every action has a role and label ("Call Ramesh"); numbers are read with their words; chart has a text label listing the values; works at 130 % font.
- **i18n:** all copy in `vsum.*` (en, hi, pa); dates formatted in IST.
- **Observability:** standard request logging; errors go through the existing error handler.

## Known gaps

- Phone calls placed from the app, time spent in the app and location on normal days are not recorded, so they are not shown.
- Houses use the raw house number (same as most of the app; see BUG-82 about grouping rules).

## Out of scope

- Volunteers seeing their own summary (later).
- A list of recent changes with voter names (decision 4).
- Exporting the summary.
