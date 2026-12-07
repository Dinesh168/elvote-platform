# Chandigarh wards + relation labels  (REQ R1–R3, W1–W4, C1–C3) · status: built

Owner (2026-12-08): Chandigarh municipal ward rolls (Ward 28 Maloya, 27,281 voters; two more wards of ~20K for two more
clients). "I don't want to change any structure of our database"; "can we fix the app for this instead of data"; "what about
ward instead of AC — it shouldn't affect old customer data"; "fix both ward for chandigarh and app relation type and once done
do ota — proper, no production issue"; "if possible create new state and dump the data if no dependency".

**No database structure change.** No existing row changes. Existing customers see exactly what they see today, except
24 Punjab men whose relative is their wife, who now show "H/o" instead of the wrong "W/o" (R2).

## Requirements

### R1 The upload understands relation words
- Behaviour: the roll upload maps the relation column to the stored letter (F / H / M / O; column unchanged):
  Father, F, S/o, D/o, पिता, ਪਿਤਾ → F · Husband, Wife, Spouse, H, W/o, पति, पत्नी, ਪਤੀ, ਪਤਨੀ → H (spouse) ·
  Mother, M, M/o, माता, ਮਾਤਾ → M · Other, Others, O, अन्य, ਹੋਰ → O. Anything else → F (as before).
- Acceptance: Given the Ward 28 file, When uploaded as it is, Then "Wife" rows are H and "Other" rows are O.
- Edge: case and spaces ignored; empty → F (as before).

### R2 Husbands show "H/o"
- Behaviour: a voter with relation H shows "W/o" when the voter is a woman, "H/o" when a man (Hindi पति, Punjabi ਪਤੀ).
  Before: always "W/o". Women: unchanged.
- Acceptance: man + H → "H/o <wife>"; woman + H → "W/o <husband>".

### R3 "Other" shows a neutral word
- Behaviour: relation O shows "Rel." (Hindi संबंधी, Punjabi ਰਿਸ਼ਤੇਦਾਰ). Before: S/o or D/o. F and M: unchanged (S/o, D/o).
- Everywhere the relation shows: voter list, search, polling day, help list, printed slip.
- Phones show the new words after their next voter download; an app that has not taken the update shows S/o (as today).

### W1 Ward wording for ward teams
- Behaviour: each state has a unit word in the server's code (`STATE_UNITS`, not the database): Chandigarh (CH) = ward,
  every other state = assembly. `/v1/me` sends `unit: 'ac' | 'ward'` with each membership. While the active team is a
  ward team (admin or volunteer mode), the app swaps the team-facing "AC / Assembly" texts for ward texts in en / hi / pa
  (Ward / वार्ड / ਵਾਰਡ; "Whole ward", "Switch ward", "Ward 28 · Maloya", …). Switching to an assembly team swaps them back.
- Super-admin screens keep "AC / Assembly" (decision 1); the team's name carries "Maloya" so "AC 28 · Maloya" is clear there.
- Register-as-admin (no team yet) keeps the assembly words.

### W2 Existing customers unchanged
- Acceptance: with an assembly team every text is identical to before (test compares all keys with the shipped files);
  after switching ward → assembly the original texts are back.

### W3 Server messages
- "Some booth numbers are not in this assembly." says "ward" for a ward team; the admin-map message too.

### W4 No schema change
- No migration. `unit` is derived from the state code in code.

### C1 Chandigarh state (production, after R/W ship)
- Code CH, census number 4, Chandigarh / चंडीगढ़, language hi, unit ward, database `demo_elvote_ch` made by the same
  state migrations as Punjab / UP (`STATES=PB,UP,CH`). Core gets one `shards` row and one `states` row (the migration
  script's own insert). API reload. Punjab / UP untouched (before/after fingerprint).

### C2 Ward 28 loaded
- Through the normal upload code (`scripts/load-ac.ts`, the same as the super-admin upload): Chandigarh, number 28, name
  "Maloya" (Hindi मलोया), final roll. File columns renamed only (header row); values as in the file. Counts checked:
  27,281 voters, 30 booths with locations.
- No team is created: the super-admin gives the ward to a party as for any assembly.

### C3 Next wards
- The same steps for the two more files (owner sends them).

## Non-functional
- Security / privacy: the roll file stays on the owner's PC and the server's /tmp during the load, deleted after; no voter
  row is printed. Offline: unit travels in `/me` (cached with the session). i18n: en / hi / pa. a11y: unchanged components.
- Performance: none (string swap on team change).

## Known gaps
- Exports and PDFs made on the server still say "AC" in headers. Delete-account's list of teams says "AC".
