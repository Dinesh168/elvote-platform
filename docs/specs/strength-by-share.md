# Booth strength by vote share + AC 03 Pathankot load  (REQ B1, D1–D3) · status: built

## Goal
Owner 2026-11-27: booth strength is worked out from **our party's vote share** in the last election, not the margin.
Then load Punjab AC 03 Pathankot (roll + 2022 results) — local first, live only on the owner's go-ahead.

## Requirements
### B1 Strength by vote share (replaces real-demo-data D3)
- Behaviour: for each booth, our share = our votes ÷ total votes of the latest loaded election.
  **Weak < 20 %**, **Moderate 20 – 40 %** (both ends Moderate), **Strong > 40 %**. No results → Moderate. An admin's own
  setting still overrides it. The team's close-contest margin (`resultMargin`) no longer changes strength; it still
  drives the Win plan's safe / swing / tough groups and "votes needed".
- Acceptance: a booth with 41 % → Strong, 40 % → Moderate, 20 % → Moderate, 19.9 % → Weak.
- AC 03 with 2022 results: INC team 29 S / 120 M / 22 W; BJP 82 / 86 / 3; AAP 17 / 122 / 32.

### D1 Roll file (prepared on the owner's PC, outside git)
- From `AC3_EN.xlsx` + `2022_AC03_meta_EN.xlsx` → the uploader's columns: English `name`, `relative_name`, `section`,
  `booth_name`, `booth_address`; Punjabi `*_local`; booth `lat`/`lng` from LOCATION; `locality` = area.
- Fixes: relation "Other" → `O` (the uploader would read it as Father); EPIC upper-cased.
- Rejected by the uploader (owner fixes): booth 10 serial 424 (age 127), booth 13 serial 752 (EPIC 5 letters + 5 digits).
  13 voters have no Gurmukhi in the Punjabi name (list given to the owner); loaded as they are.

### D2 2022 results file
- CSV: `AC No., POLLING STATION-NUMBER, Year, POLLING STATION NAME, District, Tehsil, Village, Total Votes, BJP Votes, INC Votes, AAP Votes`.
  Other parties (3,497 votes) are only in Total Votes. No 2022 electors per booth in the source.
- Parties: AAP = Aam Aadmi Party, BJP = Bharatiya Janata Party, INC = Indian National Congress.

### D3 Order
Local load via the super-admin screens (Upload roll → preview → Apply; Past results) → owner checks → fresh `pg_dump`
of live → same uploads on live. The owner creates the client team.

## Data / API changes
No schema change. `autoStrength()` in `backend-v2/src/lib/pastResults.ts`.

## Non-functional
Voter files hold personal data: kept outside the repo, never logged or printed. Live DB written only through the
super-admin upload flow after a backup.
