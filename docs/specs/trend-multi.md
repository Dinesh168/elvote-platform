# Trend: pick several places (REQ T1–T3, Z1) · status: built

## Goal
On Admin → Trend, the admin ticks several zones, blocks, areas or booths and sees one combined result. Picking by zone also has to work.

## Requirements
### T1 Checkbox list
- "Show" stays (Whole assembly / Zone / Block / Area / Booth). The second box is a checkbox multi-select (search, Select all, Done · N chosen), the same as Message volunteers.
### T2 One combined result
- Everything ticked is added together: vote share, over the years, by year, close losses, and the booths inside. The title reads "N places: A, B, C +M".
- API: `GET /v1/m/:mid/trend?level=<zone|block|area|booth>&keys=a&keys=b`. Parts are combined, unknown keys are skipped, and 404 if none is found. `key` (one place) still works for older apps. At most 500 keys.
### T3 One booth
- When exactly one booth is ticked, To win, Booth details and Start task show as before. With several booths they are hidden.
### Z1 Zone fix
- The zone list also offers "No zone" (booths in no zone) whenever the assembly has zones and some booths with results have none. Before this, in PB AC 50, 208 of 236 booths could not be reached by zone.

## Non-functional
- Admin only, scoped to the caller's own AC, bound values only, no voter rows. One request per selection, cached per key set. Labels in en/hi/pa.

## Out of scope
- Mixing kinds (for example a zone plus a booth) in one selection.

## Revision 2026-12-04: Strong / Moderate / Weak (S1–S4, confirmed)
- **S3 Meaning, the same as the Map:** the admin's own setting for the booth, otherwise our share in the last election for the team's party. Weak is under 20 %, Moderate 20–40 %, Strong over 40 % (`autoStrength`). The API returns `places.booths[].strength` as S/M/W.
- **S1 Quick picks:** when Show = Booth, chips "Strong N · Moderate N · Weak N" tick every booth of that strength. The result is combined and titled "Weak booths (42)". Ticking by hand clears the chip.
- **S2 Filter:** a booth list (Booths inside) has the chips All / Strong / Moderate / Weak with counts. Booth rows show the Map's strength colour and name.
- **S4 Counts:** shown on every chip. A chip with 0 booths is disabled.

## Revision 2026-12-04 (b): strength follows the party and every place (P1–P4, confirmed)
Before this revision, strength on Trend was always our own party's, even with BJP or INC selected, and only booths had it (zone, block and area rows showed Safe / Swing / Tough from the margin).
- **P1 Party:** Strong / Moderate / Weak uses the **selected party chip**: that party's share of the votes in the last election (Weak < 20 %, Moderate 20–40 %, Strong > 40 %). The admin's own booth setting from the Map applies **only when the team's own party is selected**. With the team's party selected, Trend still equals the Map.
- **P2 Places:** zones, blocks, areas, "No zone", a combined selection and the whole assembly get a strength too, from the same rule over the summed votes of the place. Rows show the strength dot and name instead of Safe / Swing / Tough.
- **P3 Chips:** the quick picks (Show = Booth) and the list filter count and pick by the selected party, and update when the party changes.
- **P4 Top card:** shows "<Strength> for <PARTY>" under the share.
- API: `strength` (S/M/W or null) on the response, on `children[]` and on `places.booths[]`, all for the selected party.
