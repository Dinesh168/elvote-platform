# Houses by size, with NA family groups  (REQ O1, O1b, A1, A2, V1, B1) · status: confirmed 2026-12-03

## Goal
Owner 2026-12-03: show how many houses hold 10+, 5–9, 3–4 and 1–2 voters, per assembly and per booth, and drill down
assembly → booth → house → voters. Voters without a usable house number (`0`, `00`, `.`, `-`, blank, a village name …)
must not pile up as one giant "house": they are grouped into families and labelled **NA-01, NA-02 …** so it is clear the
group is not a real house number. No family names are shown.

Production data (Punjab, 479,060 voters): 95.3 % have a real number; 9,713 are only zeros; 12,733 have no digit at all
(≈ 4.7 % missing). Uttar Pradesh: all real numbers.

## Requirements
### O1 Missing house number
A house value is **missing** when it has no digit at all, or all of its digits are zero. Digits are English (0–9),
Devanagari (०–९) and Gurmukhi (੦–੯). Examples: `''`, `.`, `..`, `-`, `,`, `ਨਾ`, `ਸ਼ਾਮਪੁਰਾ`, `0`, `00`, `0/0`, `੦` → missing;
`12`, `12/3`, `A-45`, `ਮਕਾਨ ਨੰ 99`, `१२`, `0-5` → real (kept exactly as written, trimmed).

### O1b NA family groups
- Only voters with a missing house value; inside **one booth and one section** (section number; none = one section).
- Two voters are in the same family when one's father/husband name (`relative`, English) equals the other's name, or both
  give the same father/husband name. Names compare case-blind with spaces squeezed; an empty name never matches.
  Links chain (wife → husband ← child, husband → his father).
- A voter with no match is a group of one.
- Labels: **NA-01, NA-02 …** per booth, numbered in the order of each group's lowest serial number (3 digits from 100).
- Acceptance: 12 voters of one section with house `0`, three families of 5, 4 and 3 (in serial order) → NA-01 (5),
  NA-02 (4), NA-03 (3).
- Known limit: two different fathers with the same name in one section join into one group (rare, accepted).

### Bands
Each house (real number or NA group) counted once: **10+**, **5–9**, **3–4**, **1–2** voters (active + added voters).

### A1 Dashboard "Houses by size"
New tile group **Houses by size** on the Dashboard and every place page: four tiles with the counts for that place.
Tap a band → booths ranked by that count (most first, the normal booth list) → tap a booth → that booth's Houses list
filtered to the band (house heading "House 12 · 11" or "NA-03 · 5", then its voters in serial order) → tap a voter → card.

### A2 Booth page
The booth page shows the same four tiles (worked out from the booth's voter list, same rule); a tap opens the Houses list
filtered to that band.

### V1 Admin and volunteers
- House lists, house headings and the house picker (where bar) use the new grouping: missing values appear as NA-xx,
  never as one "0" house.
- Voter list and Houses list get a **House size** filter (10+ / 5–9 / 3–4 / 1–2) with counts and a removable pill.
- "Same address voters" on a voter row uses the voter's house or NA group.

### B1 Server counters
- `stats_booth` gets `houses_xl` (10+), `houses_l` (5–9), `houses_m` (3–4), `houses_s` (1–2) (state migration 016).
- The booth recompute works out each voter's house key with the same rule (O1/O1b) and counts houses by that key, so
  `houses`, `houses_visited`, `houses_with_mobile` and the house colour counts also use the new grouping
  (before: one house per raw value, so all `0` voters were one house).
- `booth-stats` and `dashboard` totals return `housesXl/housesL/housesM/housesS` (camelCase).
- Existing data: the migration marks every booth of every party dirty; the stats worker recomputes them (≈ 1,000 voters per
  booth, a few ms each). No voter data changes.

## Out of scope
Editing house numbers, merging NA groups by hand, showing family names, polling-day screens.
