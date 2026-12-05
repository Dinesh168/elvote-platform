# Test cases: booth issues flow, fixed team code, no family names, calendar, party colours
Spec: `docs/specs/booth-issues-events-colours.md`. Server tests: `backend-v2/test/99zzzzzzz-bief.test.ts`.
App tests: `src/features/events/events.test.ts`, `src/features/join/teamCodePdf.test.ts`, `src/features/issues/boothCard.test.tsx`,
`src/features/trend/partyColours.test.ts`, `src/features/easy/fixes.test.tsx` (V2).

| TC-ID | REQ | Steps | Expected | Type | Result |
|---|---|---|---|---|---|
| TC-JC-1 | A4 | Admin A POST join-code (team has none) | 200 `{ code }`; `join_codes.code_enc` set, not equal to the code | api | |
| TC-JC-2 | A4 | Admin B (same team) GET join-code | same code | api | |
| TC-JC-3 | A4 | Admin POST join-code again | 409 `code_exists`; old code still joins | api | |
| TC-JC-4 | A4 | Super-admin (open team as admin) POST join-code | 200 new code; old code → `/v1/join/check` 422 `code_invalid`; new one OK | api | |
| TC-JC-5 | A4 | Volunteer GET join-code; admin of other team GET with this mid | 403 / 403 (or 404) | api | |
| TC-JC-6 | B1 | Legacy hash-only code: PUT `{ code: wrong }` | 409 `code_mismatch` | api | |
| TC-JC-7 | B1 | Legacy hash-only code: PUT `{ code: right }` then GET | 200; GET returns it | api | |
| TC-JC-8 | A4b | Build PDF html for a code | contains the code, team name, an `<svg` QR and the join link | unit | |
| TC-JC-9 | A4 | Team QR page, code exists | shows code + QR + Save as PDF; no "New code" for admin | manual | |
| TC-FN-1 | V2 | House sheet in where bar | subtitle "N voters", no voter name | unit | |
| TC-IB-1 | A1 | Admin GET issues?booth=45 | only booth 45 rows, counts for booth 45 | api | |
| TC-IB-2 | V1 | Volunteer GET issues?booth=114 (not own) | 403 `booth_forbidden` | api | |
| TC-IB-3 | A3 | Volunteer PATCH status resolved on an issue in own booth reported by admin | 200, `resolved_at` set, `updatedBy.name` = volunteer | api | |
| TC-IB-4 | A3 | Volunteer PATCH status on another booth's issue | 404 | api | |
| TC-IB-5 | A3 | Volunteer PATCH title of someone else's issue | 403 `not_yours` | api | |
| TC-IB-6 | A1 | Booth card helper: counts + 3 newest unresolved | right counts, resolved excluded from top 3 | unit | |
| TC-IB-7 | A2 | Add from booth page, offline | queued, shown "waiting to send" on the card | manual | |
| TC-PC-1 | A7 | Super-admin GET parties | each row has `colour`; seeded AAP-like parties have real colours | api | |
| TC-PC-2 | A7 | POST party without colour / bad hex | 422 | api | |
| TC-PC-3 | A7 | POST/PATCH party with a colour used by another party | 409 `colour_taken` | api | |
| TC-PC-4 | A7 | PATCH party colour | 200, GET shows it; admin (not super) → 403 | api | |
| TC-PC-5 | A8 | GET trend / results-map | `colours` maps each party code to its colour, unknown → `#8E8E93` | api | |
| TC-PC-6 | A8 | `partyColour()` helper | known code → its colour; unknown → grey; light colour gets outline flag | unit | |
| TC-PC-7 | A8 | Trend page / Results map "Who won" | bars, lines, chips and pins in party colours, names + % shown | manual | |
| TC-EV-1 | A5 | Admin POST event (booth 112, 1 h reminder) | 200; `remind_at = starts_at − 60 min` | api | |
| TC-EV-2 | A5 | Validation: short title, end ≤ start, bad phone, > 24 h, past date | 422 (`in_past` for past) | api | |
| TC-EV-3 | A5 | Place not in team: zone of other party, booth 999, unknown village | 404 `zone_not_found` / `booth_not_found` / `village_not_found` | api | |
| TC-EV-4 | V3 | Volunteer (112/113) POST / PATCH / DELETE | 403 `admin_only` | api | |
| TC-EV-5 | V3 | Volunteer GET events: assembly, own zone, booth 112, own village, booth 114, other zone | sees first four only | api | |
| TC-EV-6 | O1 | Team isolation: admin of other team / other party GET; PATCH other team's id | not in list; 404 | api | |
| TC-EV-7 | A6 | Admin PATCH time | `remind_at` moved, `reminded_at` NULL again | api | |
| TC-EV-8 | A6 | Admin DELETE | gone from lists; no reminder | api | |
| TC-EV-9 | O1 | Run reminder sweep with a due event | recipients = admins + volunteers of that place (not other booths); `reminded_at` set; 2nd run sends nothing | api | |
| TC-EV-10 | O1 | Stale due event (remind_at 2 h ago) | not sent | api | |
| TC-EV-11 | A6 | Month grid helper | 6×7 days Mon-first, events grouped per IST day | unit | |
| TC-EV-12 | A5 | Form validation helper | phone 10 digits, end after start, title length | unit | |
| TC-EV-13 | V3 | Volunteer calendar page | no Schedule / Edit / Cancel buttons; Call works | manual | |
| TC-NF-1 | i18n | All new keys exist in en/hi/pa | key-parity test passes | unit | |
| TC-NF-2 | a11y | 130 % font on calendar, booth card, Team QR | nothing cut off, 48 px targets | manual | |
| TC-NF-3 | security | Event / issue ids from another team | 404, no data | api | |
