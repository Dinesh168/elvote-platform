# Old-style EPIC numbers + UP AC 75 Koil  (REQ B1–B3, O1–O2) · status: built (deployed 2026-12-19)

Owner (2026-12-19): load UP AC 75 (file `Elvote-data/datadump/data/final/up/2027/AC75.xlsx`, roll 2027) and give
Anil Parashar (BJP MLA candidate) admin access. The file has 23,742 of 350,111 voters (6.8 %) with old state-format
EPIC numbers (`UP/75/123/0123456`); the importer rejected them. Owner: "fix app to accept them", "check properly in
local, then everything proper then do it production". Decisions confirmed: 1 store with `/`, 2 `ABC/1234567` → `ABC1234567`,
3 ten zones, 4 load 2022 + 2017 results, 5 deploy right after local checks with backups, 6 owner creates the Firebase login.

**No database structure change.** `voters.epic` is `varchar(20)`; the longest old EPIC is 17 characters. Existing voters,
teams and new-style EPIC behaviour are unchanged.

## Requirements

### B1 The roll upload accepts old-style EPICs
- One helper (`src/lib/epic.ts`) normalises every EPIC: spaces removed, upper case, `\` read as `/`;
  `ABC/1234567` (letters, one slash, 5–10 digits) loses the slash. Valid EPIC = new style `^[A-Z]{2,4}\d{5,10}$`
  **or** old style `^[A-Z]{2,3}/\d{2}/\d{3}/\d{6,7}$` (stored with `/`).
- Acceptance: Given the AC 75 file, When converted and uploaded, Then 0 rows fail with "EPIC looks wrong" and old EPICs
  are stored as `AA/99/999/9999999`. `XYZ`, `12345`, `UP/75/123` (incomplete) and `UP-75-123-0123456` are still rejected.
- Edge: repeated EPIC after normalising (`UP\75\…` and `UP/75/…` in one file) → "EPIC repeated in this file".

### B2 Polling day finds old-style EPICs
- `GET /v1/m/:mid/polling/find`: the one search box (`q`) treats a full old-style EPIC (with `/`, `\` or spaces) as an EPIC;
  the `epic` parameter is normalised the same way. New-style behaviour unchanged (4–10 digits, optional slash).
- Acceptance: a voter with EPIC `UP/75/123/0123456` is found by `q=UP/75/123/0123456`, `q=up\75\123\0123456`,
  `epic=UP / 75 / 123 / 0123456`.

### B3 Voter search finds old-style EPICs
- `GET /v1/m/:mid/search`: `epic=` is normalised (exact match); free text `q` that starts like an old EPIC
  (`UP/75`, `UP\75\1…`) searches EPICs that start with it, not names. Volunteer scope rules unchanged.
- Acceptance: `q=UP/75/123` lists the voter (EPIC prefix); `epic=up\75\123\0123456` finds them; a volunteer still only
  sees voters of their booths in `q` search.

### O1 Load UP AC 75 Koil (operation, local first)
- Converter (scratchpad, prints counts only) maps the Voters sheet to the upload columns:
  part_no ← part_no · sno ← sl_no · epic · name ← voter_name_en · name_local ← voter_name · relation ← relation_type ·
  relative_name ← relative_name_en · relative_name_local ← relative_name · gender · age · house_no · section_no ·
  section ← section_name_en · section_local ← section_name · mobile · booth_name ← polling_station_name_en ·
  booth_name_local ← polling_station_name · booth_address ← polling_station_address_en · lat / lng ← geo_location.
  Booths sheet → booths.area / area_local (area_en / area), Hindi address, block (Parts sheet), assembly Hindi name
  (from assembly_name_hi). Results CSV: per booth 2022 (BJP / SP / INC / BSP / Total Votes) and 2017 (… 2017).
- Loaded with `scripts/load-ac.ts` (same code as the super-admin upload, `--expect-db` guard).
- Acceptance: 449 booths, 350,111 voters (= file Summary), 0 errors, 0 held, every booth with location, results for
  449 booths × 2 years; every other assembly / database identical before and after (fingerprint).

### O2 BJP team + admin
- `createCustomer(BJP, UP, 75, 10 zones)`, candidate name "Anil Parashar"; admin `anil.admin@gmail.com` (name Anil Parashar)
  added the same way as `POST /v1/admin/admins` (audit `partyac.create`, `admin.add`).
- Owner creates the Firebase login (email + password, `emailVerified: true`) in Cloud Shell; first sign-in links by email.

## Data / API changes
- Server code only: `src/lib/epic.ts` (new), `src/lib/imports.ts`, `src/routes/polling.ts`, `src/routes/field.ts`.
- No migration, no app (client) change, no OTA. Production: 4 API files + `pm2 restart elvote-v2-demo` (few seconds).

## Non-functional
- Security: EPIC values stay bound parameters; LIKE input escaped. No new endpoint, no permission change.
- Privacy: converter and loader print counts only; converted CSV kept in the session scratchpad and deleted after the load
  (locally and on the server). No voter rows in logs or chat.
- Performance: regex checks only; load of 350k rows measured locally first.
- i18n / a11y / offline: no UI change.

## Out of scope
- Android/iOS app changes (the volunteer EPIC box already sends any text ≥ 4 characters).
- Converting old EPICs to new style (the voter card shows the old number).
