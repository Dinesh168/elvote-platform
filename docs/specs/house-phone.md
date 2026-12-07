# Houses with / without a phone  (REQ H1–H3) · status: built

Owner request 2026-12-06: dashboard tiles for houses with and without a phone number; a house counts when at least one voter in it has a number. Owner "confirm" (admins only; Houses group; test + deploy + production check).

## H1 Tiles
- Admin dashboard and place pages, Houses group: "Houses with phone" (= server counter `houses_with_mobile`: at least one voter with a number, from the roll or added) and "Houses without phone" (= houses − with phone). Same house grouping as the other house tiles. With + without = All houses.

## H2 Tap
- Dashboard / zone / block / area → booth list ranked by that number. A booth's page → its house list with only houses with (or without) a phone (`hm` param); the house list Filter has a "Phone" option for admins, shown as a removable pill.

## H3 Booth page numbers (bug fix 2026-12-07, owner "yes, fix it")
- Bug: on a single booth's page the admin's numbers are worked out from that booth's voter list, and "Houses with phone" was always 0 (so "Houses without phone" = all houses), and "Swing with phone" / "Opposition with phone" were always 0. The tile number then disagreed with the list it opens.
- Fix: the booth page counts them from its voter list with the same rules as everywhere else: houses with phone = houses where at least one voter has a number (`housePhone`); Swing / Opposition with phone = voters of that group with a number.
- Acceptance: Given a booth's voter list, When the admin opens that booth, Then "Houses with phone" = number of houses the "with phone" house list shows, "Houses without phone" = the rest, with + without = all houses, and Swing / Opposition with phone match their filtered voter lists.
- Edge cases: booth with no numbers at all → 0 with, all without; empty booth → 0 / 0; one section of a booth → counted inside that section only.
- App only (website + OTA); no server or data change.

## Data / API
- No server or database change (the counter already existed).
