# Houses with / without a phone  (REQ H1–H2) · status: built

Owner request 2026-12-06: dashboard tiles for houses with and without a phone number; a house counts when at least one voter in it has a number. Owner "confirm" (admins only; Houses group; test + deploy + production check).

## H1 Tiles
- Admin dashboard and place pages, Houses group: "Houses with phone" (= server counter `houses_with_mobile`: at least one voter with a number, from the roll or added) and "Houses without phone" (= houses − with phone). Same house grouping as the other house tiles. With + without = All houses.

## H2 Tap
- Dashboard / zone / block / area → booth list ranked by that number. A booth's page → its house list with only houses with (or without) a phone (`hm` param); the house list Filter has a "Phone" option for admins, shown as a removable pill.

## Data / API
- No server or database change (the counter already existed).
