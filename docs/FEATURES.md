> **v2 backend (2026-11-19):** `backend-v2/` (TypeScript, Fastify, PostgreSQL 16; central + per-state databases) with sample data; see `backend-v2/README.md`. The v2 app now talks to it by default (`EXPO_PUBLIC_API_MODE=mock` for the in-memory data). Added screens: sign-in (OTP), join, waiting, role switch; admin (Dashboard with charts, Map, Team approvals, Tasks/drives, More → Polling day, Zones, Branding, join code); super-admin (All states, Parties, party AC with max zones and clear data, voter-roll upload, super-admins).
>
> **v2 app (in progress, branch `feature/app-v2-frontend`):** the new iOS-style app lives in `src/` (spec `docs/specs/app-v2-frontend.md`). Built so far, on mock data: Home (next voter + task picker, booth sheet, numbers, More numbers detail pages), Voters (search, house/serial views, chips, filters from Home, inline voter card with group buttons, auto-next and Undo, lives here, needs help, mobile, same address, slip share, call), Polling day (serial keypad, ✓ Voted, Undo, already-voted warning, not-voted counts, needs-help link) and a basic Me (language). V4 added 2026-11-19: Tasks list (status, progress, days left), Surnames, Voter slip (PDF share / print / text), Help-to-vote list with Voted + Undo, full Me (sync, booth GPS location, switch role, log out). Still to do: Firebase sign-in in the app, store builds. The rest of this file describes the **old** app at the repo root.

# Feature inventory

Status legend: **Live** = wired to the API · **Static** = UI with hard-coded or empty data · **Placeholder** = image or "coming soon" · **Dead** = file exists but can't be reached.

## Drawer (`InitStack.js`)

| Drawer item (route const) | Screen file | Who sees it | Status | What it does |
|---|---|---|---|---|
| `ADD_POLITICAL_PARTY` | `CreateAccountScreen` | Super-admin | Live | `private/create_account` |
| `CREATE_ADMIN_USER` | `CreateAdminUserScreen` | Super-admin | Live | `private/create_admin_user` |
| `CREATE_CONSTITUENCY` | `CreateConstituencyScreen` | Super-admin | Live | `private/create_constituency` |
| `UPLOAD_VOTERS` | `UploadVotersScreen` | Super-admin | Live | XLSX roll import with progress |
| `CLEAR_VOTER_DATA` | `DownloadVotersApproachedDataScreen` | Super-admin | Live | `private/clear_voters_data` (despite the file name, it does **not** download) |
| `DASHBOARD` | `HomeScreen` | Admin | Live | Today, total approached, day-wise chart, opinion, volunteers, mobile, migrated |
| `AC_OVERVIEW_SCREEN` | `ACOverviewScreen` → `ACOverview` | Admin | Live | Constituency KPIs: total / approached / opinion split / mobile by opinion / migrated / volunteers / addresses |
| `MENU_LIST_SCREEN` | `MenuScreen` | Volunteer | Live | Grid of preset voter lists (see below) |
| `VOTERS_LIST` | `VoterListWithPS` | All | Live | Pick a polling station → voter list |
| `TREND_ANALYTICS` | `TrendAnalyticsScreen.{native,web}` | Admin | External | Embeds `election-trend.vercel.app` |
| `VOLUNTEERS_LIST` | `VolunteersListScreen` | Admin | Live | Search and filter volunteers |
| `POLLING_STATIONS` | `PollingStationListScreen` | Admin | Live | Booth list |
| `VOTERS_STATISTICS` | `VotersStatisticsScreen` | Admin | Live | Count + age / religion / caste / gender charts |
| `VOTERS_SEARCH_LIST` | `VotersSearchScreen` | All | Live | Name / EPIC search |
| `MAP` | `MapScreen.{native,web}` | Admin | External | Embeds a third-party map (a different URL on native and web) |
| `RECENTLY_ADDED_VOTERS_SCREEN` | `IssuesScreen` | Admin | Placeholder | Coming soon |
| `RECENTLY_DELETED_VOTERS_SCREEN` | `IssuesScreen` | Admin | Placeholder | Coming soon |
| `FORUM` | `ForumScreen` | All | Placeholder | Static image `assets/forum.png` |
| `PARTY_UPDATES` | `PartyUpdatesScreen` | All | Placeholder | Static image |
| `PRACHAR_KIT` | `PracharKitScreen` | All | Placeholder | Coming soon |
| `MESSAGES` | `MessagesScreen` | All | Placeholder | Static image |
| `ASSIGN_TASK` | `AssignTaskScreen` | All | Placeholder | Static image |
| `ACTIVATE_VOLUNTEERS` | `ActivateVolunteersScreen` | Admin | Live | Approve (assign polling station) or reject pending volunteers |
| `POLLING_DAY` | `PollingDayScreen` | All | Static | Stat tiles, all null/0; never fetches |
| `CHANGE_LANGUAGE` | `LanguageScreen` | All | Live | en / hi / mr |
| `LOGOUT` | `LogoutScreen` | All | Live | |

## Volunteer menu (`MenuScreen`) → preset filtered lists

Each one is a `screens/FilteredVoterListScreen/*` wrapper around `SingleComposite voterList` with a fixed filter:

- **General:** all voters, search, serial-number sorted, house-number (address groups → `VoterHouseIntermediateScreen`), surname (**placeholder** image)
- **Canvassing:** approached / unapproached, mobile available / not available, migrated / not migrated, recently added / deleted (placeholder)
- **Opinion:** positive / negative / undecided / uncaptured
- **Age:** 18–22 (new voters), 18–35, 35–60, 60+
- **Gender:** female / male / third gender
- **Approached in the last:** 7 / 15 / 30 / 180 days
- **Religion:** Christian / Muslim / Sikh / Hindu / other
- **Category:** General / OBC / SC / ST / other
- **From AC Overview only:** mobile available + our / opposition / swing voters
- **Registered but nothing navigates to them:** `SAME_ADDRESSS_VOTERS` (the voter row's "same address" action filters in place instead)

## Stack-pushed detail screens (`NavigationStack.js`)

| Route | Screen | Purpose |
|---|---|---|
| `POLLING_STATIONS_LIST` | `PollingStationIntermediateScreen` | Per-booth breakdown for any dashboard metric (`INTERMEDIATE_ROUTES`) |
| `VOTER_HOUSE_LIST` | `VoterHouseIntermediateScreen` | Addresses with voter counts |
| `VOTERS_COUNT_LIST` | `VotersIntermediateScreen` | Voter list from a drill-down |
| `VOTERS_VOTED_LIST` | `VotersVotedScreen` | Live-voting list for a booth |
| `VOTERS_LIST_WITH_FILTERS` | `VoterListScreen` | Voter list with filter bar |
| `VOTERS_APPROACHED_LIST` | `VotersApproachedListScreen` | Approached voters |
| `VOLUNTEERS_INTERMEDIATE_LIST` | `VolunteersIntermediateScreen` | Volunteers of a booth |
| `POLLING_STATION_ALL_DATA` | `PollingStationAllDataScreen` | Full dashboard for one booth |
| `VOLUNTEER_ANALYSIS` | `VolunteerAnalysisScreen` | One volunteer's performance |

## Voter row actions (`components/voterlistitem/VoterListItem.js`)

Mark approached (checkbox) · set opinion (`OpinionPopup`) · capture mobile (`MobileNumberPopup`) · migration status (`MigratoryStatusPopup`) · call / WhatsApp · filter same-address voters · **print voter slip** (`VoterListSlipPrint` → `PrintVoterSlip`, using party ballot no., leader name and image).

Live-voting variant (`LiveVotingVoterListItem`): mark voted.

## Dead code (imported or present but unreachable)

| File | Notes |
|---|---|
| `LiveVotingScreen` | Imported in InitStack, **not registered**. The live-voting list is reachable only through drill-downs (`VotersVotedTotal`, polling-station screen) |
| `VoterOpinionScreen`, `ResponseAnalysisScreen`, `CasteEquationsScreen`, `ScheduleMeetingScreen`, `VoterSlipPrintingScreen` | Imported, not registered |
| `MapScreenInApp.js` | Native Google Maps with ~1,300 lines of hard-coded booth coordinates; not imported |
| `firebaseConfig.js` | Shadowed by `.native.js` / `.web.js` |
| `HomeSaga` `getUsers`, empty `HomeSlice` / `PrivateSlice` / `UploadVotersSlice` / `LanguageSaga` | Scaffolding |
| `ROUTES` entries without a screen | `VOTER_SLIP_PRINTING`, `LIVE_VOTING`, `RESPONSE_ANALYSIS`, `CASTE_EQUATIONS`, `SCHEDULE_MEETING`, `ISSUES`, `HOUSE_NUMBER_SORTED_VOTERS`, … |

To re-enable a dead screen, add a `<Drawer.Screen>` in `InitStack.js` with the right role guard, then update this table.

## Web desktop layout and account deletion (2026-11-19)

- **Web desktop (spec `docs/specs/web-desktop.md`):** on the website at ≥ 1024 px, every role gets a left sidebar (icons-only 768–1023 px), page header with breadcrumbs, content up to 1200 px, desktop type scale, sortable tables (admin booth table, Team), 2-column grids (dashboard charts, volunteer Home, super-admin overview), centred dialogs (Esc closes), hover and keyboard focus states, browser-tab titles, and a split-screen sign-in. Phone apps (Android/iOS) and phone-size web are unchanged. Code: `src/design/layout.ts`, `src/design/components/Desktop.tsx`, `src/features/shell/AppShell.tsx`, `AuthScreen.tsx`.
- **Account deletion (spec `docs/specs/account-deletion.md`):** volunteer Me and admin More → Delete account (`/delete-account`): type DELETE + SMS code; signed out everywhere at once; erased after 7 days unless the user signs in again. The person is removed; their voter work stays as "Deleted user". The only admin of an AC is blocked. API: `POST /v1/me/delete/code`, `POST /v1/me/delete`; worker `eraseDueAccounts` every 10 min; migration `core/002_account_deletion.sql`.

## Customer settings (CMS), users and vote trace (2026-11-19)

Spec `docs/specs/customer-cms.md`. The super-admin (ElVote, the seller) controls each **customer** (one party in one assembly):

- **Super-admin website:** *Customers* list → *Customer settings* (`/platform/customer/[id]`) with Look (app name, logo upload, party colour), Candidate (name, photo, ballot no., slogan), Features (Map, Polling day, Zones, Tasks, Voter slip, Surnames, Help list, Booth GPS; Basic/Pro/All presets), Language (default + allowed), Plan & limits (status, valid until, max zones/volunteers/admins), Messages (candidate message on Home, WhatsApp slip text), live phone preview, copy from another customer. *Users* (`/platform/users`): search, block/unblock (reason), sign out everywhere, change role, change booths, remove from a team. Booths (Users page, team page volunteer → Booths, Add a person) are picked from a drop-down with checkboxes (search by number / booth / village, All / Selected, Select all shown, "also: <volunteer>"), with an "Add: … · Remove: …" summary and a warning when removing a booth from someone with unsent changes (spec super-admin-booths). **Team admins** change their volunteers' booths too: Team → Volunteers → *Booths* (same picker, plus crowded-booth and open-task warnings; switch *Admins change booths* per team). The volunteer's phone picks up the change on its own (push, reopen), downloads new booths, deletes removed booths' voters once nothing is waiting, and offline work made before a removal is kept for 14 days (spec admin-booths). *Vote trace* (`/platform/trace`): who changed a voter, all parties.
- **Admin:** the Branding page is removed. *Vote trace* added (own party, own AC). Features that are off are hidden.
- **Team app:** party colour across the app (auto-darkened for readability), logo and app name in the web sidebar, the person first in the header and Settings / Me card (admin: own name; volunteer: the team's candidate; party and assembly small, once — spec candidate-first; no candidate card on volunteer Home), branded voter slip, hidden features, "Subscription ended" page, blocked users signed out with a message.
- **Server:** `core/003_customer_cms.sql`; `/v1/admin/customers*`, `/v1/admin/users*`, `/v1/admin/memberships/:id`, `/v1/admin/trace`, `/v1/m/:mid/trace`, public `/files/<random>.png|jpg|webp`; checks `feature_off`, `subscription_ended`, `user_blocked`, `limit_volunteers`, `limit_admins`. `PATCH/GET /v1/m/:mid/settings` removed.
- **Not tracked:** no screen-view, activity or "last active" tracking. `audit_log` keeps management actions only and has no screen.

## Sync modes and offline safety (2026-11-19)

Spec `docs/specs/sync-modes.md`. The super-admin sets each customer's sync mode (Customer settings → Sync): **Live** (default; send at once, keep and resend when back online, retry every 30 s), **Offline** (keep on the phone until Sync now), **Scheduled** (every 1–120 min, plus on reconnect when due).
- On the phone: the volunteer's booths, voters, tasks, branding and profile are kept in SQLite (`expo-sqlite/kv-store`; IndexedDB on the web), so the app opens and works without internet. Every change is queued first with its phone time; batches of 100 (`POST /v1/m/:mid/changes/batch`); refused changes go to *Needs attention* in Me (retry/remove); logout and account deletion are blocked while changes are unsent.
- Server: per-field conflict rule (later phone time wins; Voted never undone by an older undo); `voter_contacts.field_at`; `party_constituencies.sync_mode/sync_minutes`; `memberships.last_sync_at/unsent` shown on the admin Team list.
- Status chip: Synced · Saving… · Offline · N waiting · Next sync in N min · Offline mode · N saved · N need attention.

## Polling day: location check and booth attendance (2026-11-20)

Spec `docs/specs/polling-day.md`, tests `docs/test-cases/polling-day.md`.

| Who | Where | What |
|---|---|---|
| Super-admin | Polling days (`/platform/elections`) | Poll date per state, all or some assemblies, voting hours (India time); edit, cancel, restore |
| Super-admin | Booth locations (`/platform/booths`) | Lat/long per booth, missing-only filter, edit/remove, CSV upload with check before saving |
| Super-admin | Customer settings → Polling day tab | At-booth distance per customer (50–2,000 m, default 300); link to that customer's attendance page |
| Volunteer | Whole app, inside the window | Location required (only the location screen until allowed); background check on phones; away banner + phone notification; Me shows the status |
| Admin | Booth attendance (`/admin/polling`) | Tiles, map with booth circles, filterable list (tap to call), alerts with unread badge, set missing booth locations; push notifications on phones |

API: `/v1/admin/elections`, `/v1/admin/booths`, `/v1/admin/booths/locations`, `/v1/admin/customers/:id/polling`, `/v1/m/:mid/presence`, `/v1/m/:mid/polling`, `/v1/m/:mid/polling/alerts(/seen)`, `/v1/me/push-token`; `/v1/me` memberships gain `pollingDay` and `boothRadiusM`.
DB: core `005_polling_day.sql` (`booth_radius_m`, `field_presence`, `presence_events`, `presence_seen`, `push_tokens`), state `003_polling_day.sql` (`elections.ac_nos/opens_at/closes_at`, status `cancelled`, booth location source `edited`).
Needs a phone build to verify background location and push (Google Play background-location declaration before release).

## Bilingual voter data, Hindi screens, draft → final roll updates (2026-11-20)

Spec `docs/specs/bilingual-roll.md`, tests `docs/test-cases/bilingual-roll.md`.

| Who | Where | What |
|---|---|---|
| Super-admin | Upload voter roll | Regional columns (`name_local`, `relative_name_local`, `section_local`, `booth_name_local`, `booth_address(_local)`, `locality_local`); roll type Draft / Final / Supplement and date; data language per assembly (Punjabi / Hindi); **preview** (unchanged, changed, moved booth, new, back, not in roll, held) → Apply or Cancel; held EPICs from another assembly → Move / Reject |
| Everyone | App language | English, हिन्दी, ਪੰਜਾਬੀ (customer chooses which); voter and booth names follow the app language when it is the assembly's data language, otherwise English; search finds either script |
| Volunteer | Voters | "New in roll" tag; moved voters appear in their new booth; voters not in the roll are hidden; offline changes saved before an update are kept |
| Admin | Dashboard | "Roll: Final · date · N new" and "Not in the latest roll (N)" list (`/admin/roll`); trace shows the booth of each change |

API: upload fields `rollKind`, `publishedOn`, `acNameLocal`; job `summary` + `lists`; `POST /v1/admin/imports/:id/held`, `/cancel`; `PATCH /v1/admin/acs/:state/:ac` (`regionalLang`, `nameLocal`); `GET /v1/m/:mid/roll`; voters gain `nameLocal`, `relativeLocal`, `villageLocal`, `isNew`; booths `nameLocal`, `address`, `addressLocal`, `villageLocal`; `/v1/me` memberships `dataLang`.
DB: state `004_bilingual_roll.sql` (regional columns, voter status `not_in_roll` / `moved_out`, `is_new`, `prev_part_no`, `moved_at`, `hidden_at`, `import_held`, roll kind/date, `voters (epic)` index).


## Accounts, registration and access (2026-11-20, in progress)

Spec `docs/specs/accounts-access.md`, tests `docs/test-cases/accounts-access.md`. Replaces SMS sign-in on servers (no SMS for now).

| Who | Where | What |
|---|---|---|
| Everyone | Sign in (`/login`) | **Sign in with Apple** (iPhone app and website, not Android; spec apple-sign-in), **Continue with Google** or **email + password** (create account with email verification, forgot password by email), via Firebase project `elvote-max`. Local development keeps the test code 123456 (refused in production) |
| Everyone | Your details (`/profile`) | Name, **mobile (required, not verified)**, app language — once, after the first sign-in |
| New person | Choose role (`/register`) | Volunteer (team code → booths → waiting) or Admin (request: party, state, whole state or assemblies, position → waiting) |
| Waiting | `/waiting` | Checks every 30 s and opens the app once approved; withdraw an admin request; reason shown when not approved; "Allow notifications" |
| Super-admin | Requests (`/platform/requests`) | Approve (party; whole state or assemblies; create missing customer settings) or reject with a reason |
| Super-admin | Customer page | Volunteer requests of that customer: approve with the requested booths, or reject |
| Super-admin | Users | Email shown and searchable; fix a mobile; **Admin access**: add whole state / assemblies, remove a whole-state scope |
| Super-admin | Super-admins, customer → admins | Add people **by email** (Google-verified) on servers |
| Admin with ≥ 2 assemblies | All my assemblies (`/admin/overview`) | Per assembly: volunteers, waiting requests, % voters met; tap to open |
| Everyone | Notifications | New volunteer request → that assembly's admins; new admin request → super-admins; approved / not approved / access removed → the person. Phone push (Expo) and **browser push** (Web Push, `public/sw.js`); tapping opens the right page |
| Everyone | Delete account | Confirm by signing in again (Google, Apple — then the Apple sign-in is revoked — or password) instead of an SMS code |

API: `POST /v1/auth/firebase` (Google / Apple / verified email only; Apple may have no email), `PATCH /v1/me/profile`, `/v1/me` adds `user.email`, `user.profileDone`, `accessRequest`; `POST/DELETE /v1/access-requests`; `/v1/catalog/states|acs|parties`; `GET /v1/me/overview`; `GET /v1/push/vapid-key`; super-admin `/v1/admin/access-requests(/:id/approve|reject)`, `/v1/admin/users/:id/admin-access(/state/:partyId/:state)`, `/v1/admin/customers/:id/requests(/:mid/approve|reject)`, `PATCH /v1/admin/users/:id/mobile`; `/v1/admin/super-admins` and `/v1/admin/admins` take `email`.
DB: core `006_accounts_access.sql` (`users.email`, nullable `users.mobile`, `access_requests`, `admin_scopes`, `memberships.source`). Operator: `npm run admin:super -- --email …`.

## First launch, branding and team banner (2026-11-21)

Spec `docs/specs/onboarding-branding.md`, tests `docs/test-cases/onboarding-branding.md`, mockups https://claude.ai/artifact/9ejYamEuznPrwstB8Jy43v.

| Who | Where | What |
|---|---|---|
| New device | Splash → **Welcome** (`/welcome`) → **Choose language** (`/language`) → Sign in | Shown once per device (`prefs.onboarded`); English with small Hindi until a language is chosen; the choice is saved as the device language |
| Everyone | Sign-in / registration screens | ElVote mark + wordmark at the top (phones); no language button |
| Everyone | After sign-in | No language button on page tops or the website sidebar; **Language** row in Me (volunteer), More (admin), Overview (super-admin) |
| Volunteer / admin | Me / More | Branding card (team logo or letter in the party colour, app name, party · assembly, the person); ElVote wordmark + version at the bottom |
| Admin | More → **Home banner** (`/admin/banner`) | Choose (crop 2:1) or take a photo, save, remove; PNG/JPG/WebP ≤ 2 MB |
| Super-admin | Customer settings → Look | Home banner upload |
| Volunteer / admin | Home / Dashboard | The banner full width at the top (admin: with Edit) |

API: `POST/DELETE /v1/m/:mid/banner`; `POST /v1/admin/customers/:id/upload?kind=banner`; `look.bannerUrl`, customer `bannerUrl`. DB: core `007_banner.sql` (`party_constituencies.banner_url`). App: `expo-image-picker`.

## Map & Trend, Win plan, volunteer progress (2026-11-23, spec docs/specs/map-trend.md)
- **Admin → Menu → Map & Trend** (`/admin/trend`): past results of the admin's own assembly; party chips (default own party), Zone/booth or Village view, our share + swing, vote share by year, tap a zone/village/booth to go down a level (booth: "to win this booth now", Booth details, Start a task).
- **Admin → Map → Past results** (`/admin/results-map`): booths coloured by who won or by our share, yellow ring = lost by < 50, year switch, closest booths list.
- **Admin → Menu → Win plan** (`/admin/win-plan`): votes needed, ours found, swing booths without a volunteer, booths in Swing / Tough / Safe groups.
- **Volunteer Home:** no progress card (today's target ring, days in a row, team rank, "last time we won/lost here by N" removed 2026-12-07, spec home-progress-card HP1; badges removed 2026-12-06, spec profile-settings BD1).
- **Super-admin → Past results** (`/platform/past-results`): upload election-trend CSV per state, list, delete an AC × year. Demo has sample results (`npm run sample-results -- --demo`).
- **Side menu (☰ in the top bar of every main page):** every page of the role, grouped (admin: Today / Win & analyse / Polling day / Team set-up; volunteer: My work / Polling day / Me), icon + word; switched-off features hidden.
- **Admin Dashboard:** Yesterday card (+met ▲%, +ours ▲%, best booth); "Needs you today": Quiet volunteers → **Remind** (`/admin/remind`, pick a message, send alert, once per 12 h), Map & Trend, Win plan.
- **Polling day → Call list** (`/call-list`): ours / needs-help not voted, call buttons, countdown to closing (works offline).
- **Picture tips** on Home, first use only (Skip / Next). Meeting colour buttons show icon + word (👍 ours, ◎ maybe, 👎 other).

## Easy redesign (spec easy-redesign, 2026-11-25)
- Volunteer: Home (Go to a house, last house, where bar, shortcut groups), Voters | Houses list with search / Filter / Sort / chips, house page, tinted voter card with EPIC, Poll day location first. (Spoken help removed 2026-12-06, spec profile-settings H2.)
- Admin tabs: Dashboard (Group by Zone | Area, donut, 14-day line, shortcut groups, booths here) · Reports (Complete data table, Compare, Daily work, Volunteer work, People, Not living here) · Map · Poll day (when on) or Trend · Team. Pushed pages: `/admin/place`, `/admin/booths`, `/admin/avoters`, `/admin/ahouse`, reports `/admin/r-*`.
- Super-admin: feature switches with "who gets it" (tap the row), per-person Access sheet (pause, mark, see phones, add phones, poll day). Since 2026-12-06 there are 38 switches in six groups (field work, polling day, team, analysis, dashboard tiles, voter card buttons) with Basic / Pro / All presets; Off hides it in app + website and the server refuses it (spec `docs/specs/feature-switches.md`).

## Admin and volunteer fixes, round 1 (spec admin-fixes-r1, 2026-11-25)
- Admin ☰ menu: **Search voter** (`/admin/search`, EPIC or name + address + age), **Zones · areas · booths** (`/admin/booths-all`, Zones | Areas | Booths switch), Win plan, Map & Trend, **Zone setup** (`/admin/zones`), Settings, **Sign out**; tap the name → **My profile** (`/admin/profile`). Quiet volunteers and Map rows removed. Pages under "More" open again (they were unreachable).
- Dashboard / place pages / volunteer Home: Voters group has Needs help to vote + Migrants; Age wise and Gender wise groups (no "People"); no Polling day group. Zone | Area switch when areas exist.
- Complete data opens with 10 booths, max 25. Every sheet scrolls. Errors say "No internet" only without a connection.
- Volunteer: banner at the top of Home; "Section" is "Locality"; voter card "Same address voters (n)" opens the house.

## Surnames by booth, copy EPIC, marked voter stays (spec voter-surname-epic, 2026-11-26)
- Admin → Dashboard → Surnames: **Booth** picker under the zone chips (limited to the chosen zone). Surname = last word of the name.
- Voter card: tap or long-press the **EPIC** to copy (web: clipboard; phones: share sheet with Copy).
- Voters list: a voter marked out of the current filter stays with the card open ("will leave this list") until the card closes, another voter opens, or the filter / search changes.

## Booth issues (spec issues, 2026-11-29)
- Volunteer ☰ → **Issues** (`/issues`): issues of the chosen booth (own booths only), + Report issue (category, title, details; no photos, no location), works offline.
- Admin ☰ → Today → **Issues** (`/admin/issues`): every booth of the team's assembly, Open / In progress / Resolved tiles, filters (status, booth, category), detail sheet with status, edit, delete. Super-admin gets the same page inside an opened team.
- Feature key `issues` (on by default, with "who gets it").
- Admin Map draws the team's own assembly outline (spec assembly-boundary). Super-admin → Platform → **Assembly boundaries** uploads a state's GeoJSON.
- Admin Team → Approved → **Disable / Enable** a volunteer (spec disable-volunteer).
- Location is asked only on the volunteer polling-day page (spec location-consent); admin map "where am I" and "use my location" removed.

## Booth issues flow, fixed team code, team calendar, party colours (spec booth-issues-events-colours, 2026-12-03)
- **Booth issues on the booth page:** admin booth page and volunteer Home show an Issues card (Open / In progress / Fixed
  counts, 3 newest not fixed, See all, + Add issue with the booth already set). Volunteers can now set the status of issues
  in their own booths. "Resolved" is now shown as **Fixed**.
- **Team QR code:** one fixed code per team, the same on every admin's phone; admins cannot change it, only the super-admin
  (inside the team) can replace it. **Save as PDF** prints the QR page.
- **House drop-down:** shows the house number and voter count, no family name.
- **Meetings & Events (was "Team calendar", renamed 2026-12-03):** admin ☰ → Meetings & Events (`/admin/calendar`): month view, schedule personal meetings / outreach / rallies
  / door-to-door at the whole assembly, a zone, a booth or a village, with a point of contact (name + mobile) and a
  reminder; edit / cancel. Volunteers ☰ → Meetings & Events (`/calendar`, read only, their area) and a "Today" line on Home.
  Reminders are pushed to the admins and the volunteers of that place.
- **Party colours:** super-admin sets each party's colour (real colours pre-set); Trend charts, party chips and the map's
  new **Who won** mode use them.

## Houses by size (spec house-size, 2026-12-03)
- Admin Dashboard and place pages: **Houses by size** tiles (10+, 5–9, 3–4, 1–2). Tap → booths ranked by that count → tap a booth → its Houses list filtered to that size → voters.
- Admin + volunteer voter / house lists: **House size** filter; voters without a usable house number appear as **NA-01, NA-02 …** family groups (no names), also in the house picker and house page.

## Block (spec block-ac50-meta, 2026-12-03)
Admin Dashboard switch **Zone · Block · Area** (Block/Area appear when the booth data has them), All booths page by Block,
block and area shown on booth headers and booth lists, in Punjabi when the app is in Punjabi. AC 50 (Punjab) booth names, area,
block and locations loaded from the owner's sheet.

## Trend places, meetings summary, house voter %, map meetings (2026-12-04, spec docs/specs/trend-meetings-places.md)
- Tab "Map & Trend" is now **Trend**. On the tab: **Show** drop-down (Whole assembly / Zone / Block / Area / Booth, only those with data) + a searchable second drop-down; the page updates in place. Booth rows read "23 · polling station name". The Zone/Village switch is gone.
- **Dashboard / place pages:** Meetings card — Scheduled / Completed (automatic when the end time passes) / Cancelled for the selected place; tap → `/admin/meetings` with a status switch.
- **Schedule event form:** Where (Assembly / Zone / Block / Area / Booth) → Which one → Type → Title → Date → Start / End → Point of contact → Save. Village is not offered.
- **Houses by size:** each band shows houses, voters in them and % of the place's voters.
- **Map:** "Meetings" colour mode — green ≥ 70% of the top booth's completed meetings, orange 50–70%, red under 50%; list view sorts fewest first.
- "Village" is no longer shown; Area uses the village when an assembly has no real areas (UP 361 until its areas are uploaded).

## 2026-12-04: phones, map scheduled meetings, delete meetings, volunteer visibility, smart search (spec phones-meetings-search)
- Phones group: Our / Swing / Opposition with mobile (admin dashboard, place pages, volunteer Home).
- Map Meetings mode: Completed | Scheduled switch.
- Delete meeting (admin): calendar sheet and Meetings & Events list. Dashboard card title "Meetings & Events".
- Volunteers: no Calendar row, no Today meeting on Home, no meeting reminders; admin-reported issues hidden.
- Volunteer Home: Houses by size (houses, voters, %).
- Search everywhere (`src/lib/search.ts`): word starts ("am" finds "Plata, Amister"), numbers from the start, spelling variants, "Did you mean" close spellings.

## 2026-12-04: schedule form calendar + reminder line (spec schedule-date-remind)
- Schedule a meeting: Date opens a month calendar (today circled; past and > 62 days ahead greyed). Reminder is a drop-down with "Reminder at {time}, {day}"; a time already passed shows in red and is not sent.

## 2026-12-04: notifications (spec notifications)
- 🔔 bell with unread count in the top bar (admins and volunteers) → Notifications page (newest first, unread bold; opening marks read; tap opens the screen). Kept 90 days.
- Team → Send message (admins): whole team / zones / blocks / areas / booths / volunteers, "Goes to N", 4 ready-made messages (each volunteer's language) or own text ≤ 300, confirm, max 10 a day. Paused volunteers left out.
- Polling-day presence alerts are not stored (own screen, location data).

## 2026-12-04: one "Message volunteers" page (spec message-volunteers)
- Team → Send message, Dashboard / place page → Quiet volunteers, and place pages → Message volunteers all open the same page.
- Tick list grouped by booth (booth heading ticks all), Quiet N days tags, chips All · Quiet only · Zone · Block · Area, search, Select all / Clear.
- Pre-ticked by where it was opened (team = everyone, quiet = quiet ones, place = that place). 6 ready-made messages or own text, preview, fixed "Send to N" button, ✓ screen.

- **Trend multi-select** (spec trend-multi): tick several zones, blocks, areas or booths for one combined result; "No zone" is offered when booths are unzoned.

## 2026-12-05: volunteer summary (spec volunteer-summary)
- Admin → Team → Approved: tapping a person opens their summary (Call button first; Today · 7 days · 30 days · All): voters met, houses, Ours / Swing / Opposition marked, phones added, moved / died / not found, needs help, last active, last 14 days chart, booth coverage, tasks with % done, issues reported, rank in the team, polling day (votes marked, left booth, location off), last sync, unsent, last messaged, joined.
- Each approved row keeps one-tap calling (phone button; "Call" column on the wide table). The booth page's "Volunteers here" and Reports → Volunteer work open the same summary.

## 2026-12-05: surnames by place (spec surnames-places)
- Admin → Surnames: Show = Whole assembly or tick several zones / blocks / areas / booths; tap a surname → its count in each booth of that place. "No surname" row (one-word or junk names) is always last.
- Surname rule everywhere (admin and volunteer Surnames): the last real word of a name with at least two real words; capitals merged ("SANDHU" = "Sandhu").

## 2026-12-05: dashboard, meetings, menus, wording (spec dash-menu-text)
- Dashboard "Voters by group": total as a heading + one long bar (no circle), same tappable rows.
- Dashboard / place pages: new **Booths** tiles (With volunteer, No volunteer, Strong, Moderate, Weak) → booth list with that filter; booth list Filter has Volunteers and Strength. "Not living here" tiles removed from the dashboard (Reports keeps it).
- Schedule meeting → Where: Area (2+ areas) or Booth; older meetings keep their own place when edited.
- Voter group wording: "Target" (Hindi टारगेट, Punjabi ਟਾਰਗੇਟ) instead of "Swing"; election "swing booths" unchanged.
- Admin Settings = Zones set-up, overview, banner, language, team code, account; side menu no longer repeats Zone setup / Team QR / Banner, Settings no longer repeats Polling day / Poll / Trend / Win plan / Trace.

## 2026-12-05: one message page + Needs you today (spec message-one-page)
- One "Message volunteers" page (/admin/message) from Team, Needs you today and place pages; Back returns to where it was opened. ✓ screen: "Sent to 20 · 15 on their phone · 5 only in the app".
- Phones register for notifications every time the app opens (volunteers and admins); website Me / Settings show "Allow notifications".
- "Needs you today" moved from the dashboard to the side menu (with a count badge) → page with booths where nobody went out today and quiet volunteers.

## 2026-12-05: website = phone menus, no house buttons, task notices, India time (spec web-house-task-ist)
- Website left menu shows exactly the phone's options (admins: tabs + side menu; volunteers: side menu), from one shared list.
- Volunteer Home: no "Go to a house", "Open last house" or tip card at the top.
- New task → volunteers of its booths get an in-app notice + phone notification; their Tasks list reloads when opened, on a new notice and when the app comes back.
- Server works in India time (database sessions Asia/Kolkata).

## 2026-12-05: tasks by place + surname page (spec drive-places)
- New task → Where: Whole assembly · Zones · Blocks · Areas · Booths (tick several). Booths already in a running task of the same type are greyed / left out ("N booths already have this task"). Task list shows what each task covers.
- Surnames: tapping a surname opens its own page (booth by booth); Back returns to the list as it was.

## 2026-12-06: houses with / without a phone (spec house-phone)
- Admin dashboard / place pages → Houses: "Houses with phone" and "Houses without phone" (at least one voter with a number). Booth page → house list filtered by phone; house list Filter → Phone (admins).

## Profile, Settings and header (spec profile-settings, leader-photo; 2026-12-06)
- **Header:** ☰, the person (admin: own name + the team's leader photo; volunteer: the team candidate + photo) with the party small — admin tap opens Profile; volunteer tap opens the view-only **leader card** (photo, name, party, assembly, ballot no., slogan; own Profile when the team has no candidate) — and a smaller 🔔. No speaker, no language pill; the sync pill shows only while changes are waiting.
- **Profile** (admin `/admin/profile`, volunteer tab "Profile" `/me`): admin: the team's leader (candidate) photo with Change / Add photo and Remove photo (asks first; any team admin, PNG/JPG/WebP ≤ 1 MB); volunteer: own initials plus a view-only **Your leader** group (tap photo → full screen). Own name, role · party, assembly, mobile, email, my booths (volunteer), Settings, Sign out, Delete account.
- **Settings** (admin `/admin/more`, volunteer `/settings`): you → Profile, team set-up (admin), language, notifications, sync (status, send now, problems), polling day (volunteer), switch role.
- Side menu and Settings top row: photo (admin: team photo; volunteer: initials) + name → Profile; an Account section (Profile, Settings) at the end.

## Chandigarh wards + relation labels (spec ward-relation, 2026-12-08)
- A ward team (Chandigarh) reads "Ward 28 · Maloya", "Whole ward", "Switch ward" … in en / hi / pa; assembly teams and super-admin screens unchanged (`src/i18n/ward/*.json`, `src/i18n/unit.ts`).
- Relation: a husband shows "H/o" (पति / ਪਤੀ), "other" relatives "Rel." (संबंधी / ਰਿਸ਼ਤੇਦਾਰ), everywhere the relation shows (list, search, polling day, help list, slip).

## 2026-12-08: marking inside tasks, clear a mark, edit a number (spec task-marking)
- Inside a task the voter just marked (group, Met, phone…) stays with its card open ("Visited" shown) until the card closes; then it moves to Done.
- The All / Our / Target / Opp / Not met counts inside a task count the whole task; a group chip lists the whole task (the To visit / Done switch shows with All only). Visited voters carry a "Visited" tag.
- Tapping the selected Our / Target / Opp again clears the mark (Undo puts it back); voter list, house page and tasks.
- A saved phone number has "Edit number" next to Call (change only; empty / invalid never saved). The keypad Done key now saves the number.
- The Met toast has no Undo (a visit cannot be taken back).
- A task opens on its own page from Tasks (Back = Tasks, path "Tasks › <task>"); the Voters tab is never inside a task, so marks made there never count as task visits.
