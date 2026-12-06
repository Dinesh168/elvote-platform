# December 6 fixes and additions  (REQ I1–I11) · status: built

Owner request 2026-12-06 (11 items), checked first, then confirmed. Built one by one in the order
I6 → I11 → I8 → I1 → I5 → I3 → I2 → I9 → I4 → I10 → I7; each is tested and deployed on its own.
Nothing outside these items changes.

## Decisions (owner)
1. I2: phone numbers stay hidden in volunteer search.
2. I4: Directions on the volunteer Home next to the booth name, and on the Polling day tab.
3. I9: "Phones collected" = numbers added by the team (not already in the voter roll).
4. I10: show the percentage **and** the exact number together.
5. I7: validation on the local server; production read-only.
6. Order as above.

## I6 First-time voter task = dashboard rule · built
- Found: task segment first_time was age 18–20; the dashboard (stats first_time, filter a1) uses 18–22.
  Production: PB AC 50 task 4,016 vs dashboard 9,373; UP AC 361 4,852 vs 8,043.
- Change: DRIVE_SEGMENTS.first_time = 18–22. Progress is computed live, so existing tasks show the right count at once.
- Acceptance: for every task kind (women, first_time, young, senior, target, our, migrated) the task's targeted
  count over the whole assembly equals the matching dashboard total (female, firstTime, young, senior, target, our, moved).

## I11 Volunteer count · built
- Found: the dashboard Volunteers tile added volunteers per booth (AC 50 INC: 6 people shown as 19; AC 361 BJP: 30 as 284); Team's Approved tab had no count.
- Change: booth-stats returns each booth's volunteer ids (`volIds`); the app counts each person once. Team shows Approved (N) and "N volunteers" under the title.
## I8 Back goes to the dashboard · built
- Found: Tasks, Team, Map and Settings had no Back (bottom-bar pages), so leaving them went to the Dashboard; six pages (Surname, Needs you today, Notifications, Message, Switched off, website crumb) bypassed the history Back.
- Change: those use the history Back (`goBackOr`); the four pages show Back when opened from another page (not from the bottom bar).
## I1 Task status by zone / block / area / booth · built
- Change: the task list returns progress per booth (`byBooth` with zone, block, area); the task sheet narrows from the task's level (whole assembly / zones → zone → block → area → booth; blocks → block → …; areas → area → booth; booths → booth), skipping a level the assembly has no names for.
## I5 Reports into the side menu · built
- Reports left the admin bottom bar; it is in the side menu (Win & analyse) and the website menu, following the Reports switch.
## I3 Admin search by mobile · built
- Search voter has EPIC · Name · Mobile for admins. 10 digits (+91, spaces ignored); matches the team-added number, or the roll number when the team has none. Volunteers cannot search by mobile (403). Known gap: no index on mobile; fine for an occasional admin search.
## I2 Volunteer search (view only) · built
- Volunteers have Search voter in the side menu: whole assembly by EPIC or name. Every result is view only (no tap); voters outside their booths show no group, help, residence, vote or phone. Follows the Search switch.
## I9 Phones collected · built
- A voter whose number was collected by the team (not the roll number) carries `phoneAdded`. Admin dashboard Phones group has a "Phones collected" tile (booth list → voters, counted live per booth); volunteer Home Phones group has the same tile for their booths.
## I4 Directions to the booth · built
- "Directions to booth" on volunteer Home (under the booth bar) and on Polling day: one booth → Google Maps directions; several → pick a booth; booths with no location are shown and cannot be picked.
## I10 Percentage with the exact number · built
- Added the count next to every % that showed alone: super-admin Overview (contacted/voters), admin poll booth rows (voted/total), the Met % tile and Complete-data cells (met), the report donut (met), Trend (votes with each share, vote change with the swing, votes per zone/booth row, party bars), Last election on the map (votes per party). Places that already showed both were left as they were.
## I7 Polling day end-to-end check · built
- Validated on the local server (see test cases TC-I7-1): election window and clash rule, booth locations, attendance (location off / at booth / poor reading ignored / away after two readings a minute apart / returned), admin and super-admin live page, alerts and seen, mark voted / undo and turnout totals, find by EPIC / booth + S.No / name, window closed. Production (read-only): next elections PB 14 Feb 2027, UP 1 Mar 2027; UP AC 361 has 103 of 394 booths without a location.

## Owner feedback 2026-12-06 (after testing) · built
### I11b Team count = dashboard count
- Found: Team listed 7 approved (6 volunteers + the admin) while the dashboard said 6 volunteers.
- Change: Team's Approved list is in two groups, "N volunteers" and "N admins"; the All / Out / Quiet chips count volunteers only; the tab no longer shows a mixed count.
### I1b Task page: the admin picks how to see it (replaces the tap-to-narrow sheet)
- A task opens its own page: progress (% · done / targeted), **See by** zone / block / area / booth (levels this task has),
  **Only in** any zones / blocks / areas above that level (optional, several), **Order** least done / most done / name.
  Delete task is on the page and now asks to confirm.

## Owner feedback round 3–4 (2026-12-06) · built
- R3: dashboard Houses tiles show % of houses; Booths tiles show % of booths; Trend charts get a Party · Votes · Share table and a per-year table (share · votes).
- R4: "Only in" on the task page lists the places of the chosen "See by" level. One shared PlaceCard (number + name on the left, % on the right,
  counts on the next line, status last; names wrap up to 3 lines) on the task page, Trend booth list and dashboard booth list.
