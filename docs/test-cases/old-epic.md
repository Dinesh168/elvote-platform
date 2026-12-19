# Test cases: old-style EPIC numbers + UP AC 75 Koil (spec docs/specs/old-epic.md)

| TC-ID | REQ | Steps | Expected | Type | Result |
|---|---|---|---|---|---|
| TC-OE-1 | B1 | checkRow with `UP/75/123/0123456`, `UP/75/123/012345`, `ABC/75/123/0123456` | accepted, stored as given (upper case, `/`) | unit | pass |
| TC-OE-2 | B1 | checkRow with `up\75\123\0123456`, ` UP / 75 / 123 / 0123456 ` | accepted, stored `UP/75/123/0123456` | unit | pass |
| TC-OE-3 | B1 | checkRow with `ABC/1234567` | accepted, stored `ABC1234567` | unit | pass |
| TC-OE-4 | B1 | checkRow with `ABC1234567`, `abc1234567` (new style) | unchanged behaviour: `ABC1234567` | unit | pass |
| TC-OE-5 | B1 | checkRow with `XYZ`, `12345`, `UP/75/123`, `UP-75-123-0123456`, `U/75/123/0123456`, `UP/75/123/01234567` | "EPIC looks wrong" | unit | pass |
| TC-OE-6 | B1 | stage a 3-row CSV: old EPIC with `/`, same EPIC with `\`, one new | second row "EPIC repeated in this file" | api | pass |
| TC-OE-7 | B2 | volunteer polling find `q=UP/75/123/0123456`, `q=up\75\123\0123456`, `epic=UP / 75 / 123 / 0123456` (test voter given that EPIC) | the voter is found each time | api | pass |
| TC-OE-8 | B2 | polling find with a new-style EPIC (lower case) and `part+sno` | unchanged (found) | api | pass |
| TC-OE-9 | B3 | admin search `q=UP/75/123` and `q=up\75\123` | voter listed (EPIC prefix), not a name search | api | pass |
| TC-OE-10 | B3 | admin search `epic=up\75\123\0123456` | voter found | api | pass |
| TC-OE-11 | B3 | volunteer search `q=UP/75/123` when the voter is in another booth | not listed (scope unchanged) | api | pass |
| TC-OE-12 | all | full server suite + lint + tsc | all pass | ci | pass: server 474/474, tsc clean, eslint 0 errors |
| TC-OE-13 | O1 | local: convert AC75.xlsx (counts only) | 350,111 rows, 449 booths, 0 rows dropped | manual | pass: 350,111 rows, 449 booths; 3 rows have no name at all |
| TC-OE-14 | O1 | local: load-ac.ts into local `elvote_up` | staged 350,111 ok, 0 failed, 0 held, merge done; time noted | manual | pass: 350,107 ok, 4 skipped (3 no name, 1 EPIC repeated once `\` = `/`; owner: <20 → skip), 0 held; 3 m 43 s |
| TC-OE-15 | O1 | local: check DB | 449 booths all with location, area, Hindi name; voters by gender = file (M 185,199 / F 164,896 / T 16); relation F 215,720 / H 129,087 / M 3,085 / O 2,219; 23,742 old EPICs; 7,471 mobiles; results 449 × 2022, 449 × 2017 | manual | pass (minus the 4 skipped): M 185,197 / F 164,894 / T 16; F 215,718 / H 129,085 / M 3,085 / O 2,219; 23,741 old EPICs; 7,471 mobiles; 449 × 2017 + 449 × 2022 |
| TC-OE-16 | O1 | local: other assemblies unchanged (fingerprint before/after) | identical | manual | pass: PB / CH / HR identical; only AC 75 + team rows new |
| TC-OE-17 | O2 | local: team BJP × UP 75 + admin; API as that admin: /v1/me, dashboard, booth list, search old EPIC, polling find | all 200, counts match | api (manual) | pass: admin 17 GET screens 200, dashboard 350,107; volunteer booth 1 only (booth 2 → 403); old-EPIC search + polling find |
| TC-OE-18 | O1/O2 | production: backups, deploy, load, team, admin; fingerprint before/after; /health | 200, only AC 75 rows + team rows new, every other table identical | manual | pass 2026-12-19: load 2 m 53 s; PB / CH / HR 0 changes, AC 361 unchanged; /health 200 |
| TC-OE-19 | O2 | owner signs in as anil.admin@gmail.com | lands on BJP · Koil (AC 75) admin home | manual (owner) | waiting for owner (Firebase login first) |
