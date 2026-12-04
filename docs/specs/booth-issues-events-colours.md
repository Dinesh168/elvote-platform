# Booth issues flow, fixed team code, no family names, team calendar, party colours
(REQ A1–A8, V1–V3, O1, B1–B6) · status: confirmed 2026-12-03

Owner 2026-12-03: "in booth give option to view issue and add issue — proper flow; team code or QR code should be fixed
once generated; no need to show family name in drop downs; give option called schedule event / meet — personal /
outreach event — select area or booth, zone etc., then take phone number and name of point of contact, and alert —
like team calendar; give option to give colour for party when created, use only those colours in trend analysis."

Owner decisions (2026-12-03): volunteers and admins both view / add issues on the booth page; both can change status
(volunteer only in own booths); only the super-admin can replace a team code, admin cannot change it; Save QR as PDF;
admins create events, volunteers only see them; reminders go to all admins + the volunteers of the event's place;
event types as proposed; party colours = each party's real colour (Wikipedia list); build order as below.

**Build order** (each can ship as its own OTA): 1 team code (A4, A4b, B1) → 2 family names (V2) → 3 booth issues
(A1–A3, V1) → 4 party colours (A7, A8) → 5 calendar (A5, A6, V3, O1).

## Users & entry points
| Who | Where |
|---|---|
| Admin | Booth page (`/admin/place?booth=N`) → **Issues** card. Side menu → **Team QR code** (view + Save PDF). Side menu → **Calendar** (`/admin/calendar`). |
| Volunteer | Home → **Issues in booth N** card. Side menu → **Calendar** (`/calendar`), Home → **Today** line. |
| Super-admin | Platform → Parties (colour). Open team as admin → Team QR → **Replace team code**. |

## Requirements

### 1. Team code

#### A4 One fixed team code per team
- Behaviour: the server keeps the code encrypted (AES-256-GCM, key derived with HKDF from `JWT_SECRET`, label
  `elvote-join-code`) next to the existing hash, so it can show it again. `GET /v1/m/:mid/join-code` returns
  `{ code | null }` to any admin of the team. The admin page shows the same code and QR on every device.
  - No code yet → admin sees **Create team code** once. After that, there is **no** "New code" button for admins.
  - `POST /v1/m/:mid/join-code` when an active code exists → 409 `code_exists` ("Only the super-admin can change the team code.").
  - Super-admin: opens the team as admin (existing "open team as admin", spec usability-r2 S2) → Team QR shows
    **Replace team code** (confirm pop-up: old code and printed QR stop working at once). Server: the same
    `POST /v1/m/:mid/join-code` is allowed to replace only when the caller is the super-admin (`asSuperAdmin`).
    Audit `joincode.new` / `joincode.replace`.
- Acceptance: Given admin A created code `K7P2Q9XM`, When admin B (another phone) opens Team QR, Then B sees `K7P2Q9XM`
  and the same QR, and no button to change it. When A calls POST again → 409. When the super-admin replaces it →
  the old code fails `/v1/join/check` with `code_invalid`, the new one works.
- Edge: offline → page shows the last code it loaded (kept on the phone) with "may be old" note; error → retry.

#### A4b Save QR as PDF
- Behaviour: **Save as PDF** button under the QR. One A4 page: party name / app name, assembly, the QR (large, SVG made
  by the `qrcode` package), the code in big letters, "Scan with the phone camera or open ElVote → Join team → type the
  code". Phone: PDF via `expo-print` + share sheet (save / WhatsApp / print). Web: print dialog (Save as PDF).
- Acceptance: tapping it on Android opens the share sheet with a one-page PDF named `team-code-<ac>.pdf`.

#### B1 Codes that already exist
- Behaviour: an existing active code has only a hash. When an admin opens Team QR and the phone still remembers the code
  (`elvote.teamcode.<mid>`), the app sends it once with `PUT /v1/m/:mid/join-code { code }`. The server accepts it only
  if `sha256(code)` matches the team's active code and nothing is stored yet; then stores it encrypted.
  If no phone has it, the super-admin replaces the code once (admin sees "Ask the super-admin for the team code").
- Acceptance: wrong code → 409 `code_mismatch`; already stored → 200 no change; other team's code → 409 `code_mismatch`.

### 2. Drop-downs

#### V2 No family names in drop-downs
- Behaviour: the House picker (where bar) shows "House 12" and "5 voters" — never the head of family's name.
  All other pickers checked: booth (number + polling station), section (name + count), surnames page is a list, not a
  drop-down (unchanged).
- Acceptance: the House sheet has no voter name anywhere; subtitle is the voter count.

### 3. Booth issues flow

#### A1 / V1 Issues card on the booth page
- Behaviour: admin booth page (PlaceView, one booth) and volunteer Home (current booth) show an **Issues** card:
  "N open · M in progress · K fixed", the 3 newest unresolved issues (icon, title, status word), **See all** and
  **+ Add issue**. Empty → "No issues in this booth" + Add. Hidden when the `issues` feature is off for the person.
  Volunteer: only own booths (server already returns 403 `booth_forbidden` otherwise).
- Acceptance: booth 45 page shows only booth 45 issues and the right counts; volunteer of booths 112/113 on booth 112
  sees only 112.

#### A2 Add from the booth
- Behaviour: **+ Add issue** opens the form with the booth fixed (no booth picker). Save → form closes, back on the booth
  page, the new issue is first in the card, counts updated. Offline → queued (existing outbox) and shown "waiting to send".
- Acceptance: add on booth 45 → card shows it at the top with **Open** without leaving the page.

#### A3 Open, update status
- Behaviour: tap an issue (card or See all) → detail sheet: category, booth, details, reporter, dates, **status buttons
  Open / In progress / Fixed** for admins (any booth) **and volunteers (own booths, any issue in them)**; Edit (admin any,
  volunteer own open ones); Delete (admin). After a change the sheet shows who changed it and when ("Fixed by Ravi, 3 Dec").
  Closing returns to where it was opened (booth page or Issues list).
- Server: PATCH `status` allowed for volunteers on issues of their own booths; other fields keep the old rule (own + open).
  `updated_by` returned as `updatedBy { name, role }`.
- Acceptance: volunteer Suresh (112) marks an issue in 112 Fixed → saved, `resolved_at` set, audit row; same call on a
  114 issue → 404. Admin can set any status.
- Wording: status `resolved` is shown as **Fixed** (en) / **ठीक हुआ** (hi) / **ਠੀਕ ਹੋਇਆ** (pa).

### 4. Party colours

#### A7 Party colour
- Behaviour: `parties.colour char(7)` (`#RRGGBB`). Super-admin → Parties: create form has a colour (required: swatches of
  real party colours + custom hex), each party row shows its colour dot, **Edit colour**. Two parties cannot share a
  colour (409 `colour_taken`).
- Seed / migration sets the real colours (Wikipedia "Module:Political party", 2026-12-03):
  BJP `#FF9933`, INC `#00BFFF`, AAP `#0072B0`, SAD `#0F204A`, SP `#FF2222`, BSP `#22409A` — matched on short name.
- API: `GET /v1/admin/parties` adds `colour`; `POST /v1/admin/parties` requires `colour`; `PATCH /v1/admin/parties/:id { colour }`.

#### A8 Trend uses the party colours
- Behaviour: trend / results-map responses add `colours: { [partyCode]: '#RRGGBB' }` (party codes matched on
  `short_name`, then `name`; unknown codes such as IND / OTH → grey `#8E8E93`). Trend page: party chips show the colour
  dot; vote-share bars and the over-years lines use each party's colour; year rows use it for the bar. Results map gets
  a new colour mode **Who won** (pin = winning party's colour, legend lists parties with booth counts).
  Win/lose meaning (won / close / lost) keeps green / amber / red, because those are not party data.
- Text label and % are always shown next to colour (a11y: never colour only). Very light colours get a dark outline.
- Acceptance: AAP team trend → AAP bar `#0072B0`, INC bar `#00BFFF`, SAD line `#0F204A`; a CSV party with no row in
  `parties` is grey.

### 5. Team calendar

#### A5 Schedule an event
- Behaviour: admin → Calendar → **+ Schedule**. Form:
  - **Type** (icon chips): Personal meeting · Outreach event · Rally · Door-to-door · Other
  - **Title** (3–120, required)
  - **Date** (calendar) · **Start** and **End** time (15-min steps; end after start; default 1 h)
  - **Place**: Whole assembly · Zone · Booth · Village, then pick from the team's lists (zones of the team, booths of the
    assembly, villages = booth localities)
  - **Point of contact**: name (2–80) and phone (10-digit Indian mobile, required)
  - **Reminder**: None · 15 min · 1 hour · 1 day before (default 1 hour)
  - **Notes** (optional, ≤ 1,000)
- Acceptance: saved event appears on its day for admins and for the volunteers of that place.
- Edge: past date → allowed only for today (start ≥ now − 1 h) else 422 `in_past`; zone/booth/village not in the team → 404.

#### A6 Team calendar page
- Behaviour: month grid (Mon–Sun, Indian date format, today ringed), a dot per day with events (coloured by type, max 3);
  list of the chosen day's events below (time, type icon + word, title, place, contact). Tap → detail: **Call** contact
  (tel:), WhatsApp, Edit, **Cancel event** (confirm; soft delete; reminder not sent). "Upcoming" list under the month
  (next 10). Month arrows.
- Acceptance: admin sees all team events; editing time re-arms the reminder.

#### V3 Volunteer sees events of their area
- Behaviour: `/calendar` read-only (no Schedule / Edit / Cancel). Shows events for the whole assembly, zones that contain
  one of their booths, their booths, and villages of their booths. Home shows **Today: 5:00 PM Outreach — Ward 3** (first
  event today) when there is one; tap → calendar.
- Acceptance: volunteer of booth 112 (zone North, village Rampur) sees assembly + North + 112 + Rampur events, never booth
  113's or zone South's. API call with someone else's event id → 404.

#### O1 Reminder alert
- Behaviour: at `starts_at − reminder`, the server sends one push (phone + web push, existing `notify`) to: all approved
  admins of the team + approved, not paused volunteers whose booths are in the event's place (assembly → all). Text in each
  person's language: "📅 In 1 hour: Outreach — Ward 3 · 5:00 PM · Contact Ravi". Tap → calendar.
  A server timer (every 60 s, like the existing presence job) picks due events with `UPDATE … SET reminded_at = now()
  WHERE reminded_at IS NULL AND remind_at <= now() AND remind_at > now() - interval '30 minutes' RETURNING …`, so each
  reminder is sent once even with several API processes, and a server that was down does not send stale ones.
- Acceptance: event at 17:00 with 1 h reminder → push at ~16:00 to the admins and booth-112 volunteers; nothing to booth-113
  volunteers; editing the time resets `reminded_at`; cancelled events send nothing.

### B2 Table `team_events` (each state DB, migration `state/014_team_events.sql`; not `events`, to keep it apart from `contact_events`)
| column | type | notes |
|---|---|---|
| id | uuid PK | default `uuid_v7()` |
| party_id | uuid NOT NULL | RLS `party_only` |
| party_ac_id | uuid NOT NULL | team |
| ac_no | smallint NOT NULL | |
| kind | text NOT NULL | `personal, outreach, rally, door_to_door, other` |
| title | text NOT NULL | 3–120 |
| starts_at, ends_at | timestamptz NOT NULL | `ends_at > starts_at`, ≤ 24 h long |
| place_level | text NOT NULL | `assembly, zone, booth, village` |
| zone_id | uuid | when zone |
| part_no | smallint | when booth |
| village | text | when village (booth locality, ≤ 120) |
| contact_name | text NOT NULL | 2–80 |
| contact_phone | text NOT NULL | 10 digits |
| remind_min | smallint NOT NULL default 60 | 0 = none, 15, 60, 1440 |
| remind_at | timestamptz | `starts_at − remind_min` (NULL when none) |
| reminded_at | timestamptz | set when sent |
| notes | text | ≤ 1,000 |
| created_by, updated_by | uuid | |
| created_at, updated_at, deleted_at | timestamptz | soft delete |
Indexes: `(party_ac_id, starts_at) WHERE deleted_at IS NULL`; `(remind_at) WHERE reminded_at IS NULL AND deleted_at IS NULL`.

### B3 Events API (under `/v1/m/:mid/`)
| Method | Path | Who | Notes |
|---|---|---|---|
| GET | `events?from&to` | member | `from`/`to` ISO dates, max 62 days; volunteer: only own-area events |
| POST | `events` | admin | body as A5; returns the event |
| PATCH | `events/:id` | admin | any field; time / reminder change resets `reminded_at` |
| DELETE | `events/:id` | admin | soft delete (cancel) |
Errors: 403 `admin_only`, 404 `not_found`, 404 `zone_not_found` / `booth_not_found` / `village_not_found`,
422 `in_past`, 422 validation. Audit `event.create / event.update / event.cancel`.

### B4 Join code API — see A4 / B1. Core migration `core/014_join_code_store.sql`: `join_codes.code_enc text`.
### B5 Parties colour — core migration `core/015_party_colour.sql`: `parties.colour char(7)` + real colours + unique index.
### B6 Issues API change — PATCH status by volunteers in own booths; response adds `updatedBy`, `updatedAt`.

## Non-functional requirements (elvote-production)
- **Security:** bound parameters only; scope from membership (`res.locals`-style `requireMembership`), never body ids;
  events and issues filtered by `party_ac_id` **and** party RLS (`inParty`); volunteer area computed on the server.
  Join code encrypted at rest (AES-256-GCM, random 12-byte IV, auth tag), never logged; code endpoints admin-only.
- **Privacy / DPDP:** contact phone is a team member / local contact, shown only inside the team; not logged; no voter data
  in events; push text has no voter data.
- **Performance:** events by month (≤ 62 days, indexed); reminder sweep uses a partial index; push batched by the existing sender.
- **Offline:** issues as before (outbox). Calendar and Team QR show the last loaded data (react-query cache) with an
  offline note; creating events needs a connection (clear message).
- **A11y:** icon + word on every button, 48 px targets, calendar days have labels ("3 December, 2 events"), colour never
  the only signal (party name and % beside colour), 130 % font.
- **i18n:** all text in en / hi / pa (`events.*`, `qr.*`, `issues.*`, `pcol.*`).
- **Observability:** audit rows for every create/update/delete; reminder sweep logs counts only.

## Known gaps
- Encrypted join codes depend on `JWT_SECRET`; if it is ever rotated, the super-admin must replace each team code.
- Reminder alert needs the person to have allowed notifications (push token). Without it they still see the event in the calendar.
- Events are not added to the phone's own calendar app (would need a native module → later).

## Out of scope
Recurring events, RSVP / attendance, inviting named people, event photos, phone-calendar sync, volunteers creating events.
