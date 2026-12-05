# Trend: booths for the whole assembly  (REQ R1–R3) · status: confirmed

Owner request 2026-12-05: on Trend with Whole assembly the bottom list showed zones with Strong / Moderate / Weak; the owner wants booths, and the All / Strong / Moderate / Weak options for whichever party is picked. Owner "confirm" (defaults: zone list replaced by the booth list, booth-number order, test then deploy).

## R1 Booths at the bottom

- Whole assembly → the bottom list is every booth with results ("12 · name"): our %, change since the last election, won / lost by N; booth-number order. Tapping a booth opens its Trend page.
- The zone list is no longer shown here; zones stay under Show = Zone (ticked zones).

## R2 Server

- `GET /v1/m/:mid/trend?level=assembly` also returns `booths: TrendChild[]` (same fields as `children`, each with `strength` for the chosen party). `children` is unchanged for other callers.

## R3 Chips for the chosen party

- All · Strong · Moderate · Weak chips (with counts) above the booth list; All by default.
- Own party: the Map's strength (admin setting, else worked out). Any other party: from its vote share in the last election (< 20 % Weak, 20–40 % Moderate, > 40 % Strong).
- Changing the party (or the place picked at the top) resets the chips to All (also fixes BUG-5 for this screen).

## Acceptance

- Whole assembly, own party: Weak shows only weak booths; counts match the Map. Picking another party changes the counts; Weak then lists booths where that party is weak.

## Non-functional

- No schema change; counts only; existing i18n keys (`trend.all`, `bmap.*`, `trend.children.booths`).
