# December 6 fixes and additions  (REQ I1–I11) · status: in progress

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

## I11 Volunteer count · planned
## I8 Back goes to the dashboard · planned
## I1 Task status by zone / block / area / booth · planned
## I5 Reports into the side menu · planned
## I3 Admin search by mobile · planned
## I2 Volunteer search (view only) · planned
## I9 Phones collected · planned
## I4 Directions to the booth · planned
## I10 Percentage with the exact number · planned
## I7 Polling day end-to-end check · planned
