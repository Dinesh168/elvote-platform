# Test cases: super-admin booths (spec docs/specs/super-admin-booths.md)

| TC-ID | REQ-ID | Steps | Expected | Type | Result |
|---|---|---|---|---|---|
| TC-SB-1 | SB6 | Super-admin GET team members after a volunteer synced with 3 unsent | item has unsent 3 and lastSyncAt | api | pass |
| TC-SB-2 | SB7 | PATCH /v1/admin/memberships/:id with all 25 booths of AC 66 (was max 20) | 200; volunteer has 25 booths; audit member.update | api | pass |
| TC-SB-3 | SB7 | PUT team booths / POST add volunteer with 60 numbers incl. unknown ones | refused as booth_invalid (not as too many) | api | pass |
| TC-SB-4 | SB7 | PUT team booths with all 25 booths | 200, 25 booths | api | pass |
| TC-SB-5 | O1 | Admin approve with 51 booths | refused (admin limit 50 since spec admin-booths AB14; was 20) | api | pass |
| TC-SB-6 | O1 | Volunteer / admin token calls the super-admin routes | 403 | api | pass |
| TC-SB-7 | SB1 | Picker: open, search "97", tick; search a village name | 97 found by number and by name; ticking adds it | ui | pass |
| TC-SB-8 | SB1 | Picker: All / Selected switch; Select all shown | Selected shows only ticked; Select all ticks every shown booth | ui | pass |
| TC-SB-9 | SB5 | Booth also held by another volunteer | row shows "also: <name>" (not the volunteer himself) | ui | pass |
| TC-SB-10 | SB2 | Team page: change 31,32,33 → 31,32,97; Save | summary "Add: 97 · Remove: 33"; setMemberBooths(team, member, [31,32,97]) | ui | pass |
| TC-SB-11 | SB2 | Nothing changed / everything unticked | Save disabled | ui | pass |
| TC-SB-12 | SB6 | Remove a booth from a volunteer with unsent 12 | warning with 12; button "Remove anyway and save"; no warning when only adding | ui | pass |
| TC-SB-13 | SB3 | Add a person → Volunteer → tick 2 booths → Add | addVolunteer(..., [those 2]) | ui | pass |
| TC-SB-14 | SB4 | Users page: reason + tick 97 → Save booths | updateMembership(id, { reason, booths }) ; disabled without reason | ui | pass |
| TC-SB-15 | O1 | Source check | admin/team.tsx, MultiSelect.tsx, admin.ts approve unchanged in this change (git diff) | unit | pass (that release); retired 2026-12-07 by spec admin-booths, which changes those files on purpose |
| TC-SB-16 | all | Website on AC 151 demo (owner): pick, save, check volunteer's booths | works; nothing else changes | manual | owner |
| TC-SB-17 | all | Hindi / Punjabi, 130% text, 360 px wide | labels translated; nothing overlaps | manual | owner |
