# Test cases: header, Profile, Settings (spec docs/specs/profile-settings.md)

| TC-ID | REQ-ID | Steps | Expected | Type | Result |
|---|---|---|---|---|---|
| TC-PS-1 | H2/H4 | Render TeamBar with voice on | no speaker button, no language pill | ui | pass |
| TC-PS-2 | H1/NV1 | Tap header person: admin / volunteer | push /admin/profile / /me | ui | admin: pass; volunteer superseded by TC-LP-12/13 (leader card) |
| TC-PS-3 | H5 | SyncBadge with nothing waiting / 3 waiting | nothing rendered / "3 to send" pill | ui | pass |
| TC-PS-4 | PR1 | Profile as volunteer | own name, "Volunteer · party", AC, mobile, booths, Settings row, Sign out, Delete account | ui | pass |
| TC-PS-5 | PR1 | Profile as admin | own name, "Admin · party", email, no booths | ui | pass |
| TC-PS-6 | ST1 | Volunteer Settings | profile row with own name, Language, Sync; no Sign out | ui | pass |
| TC-PS-7 | NV1 | Side menu sections | Account section with Profile + Settings for both roles; no volunteer Language item | unit | pass |
| TC-PS-8 | BD1 | Source | no Badges component anywhere | unit | pass |
| TC-PS-9 | H2 | Super-admin customer switches | no "voice" switch | unit | pass |
| TC-PS-10 | P2 | Tap own photo | full-screen viewer, ✕ closes | ui | withdrawn (owner 2026-12-06: no personal photo; initials circle) |
| TC-PS-11 | H3 | Bell size | 40 × 40 | manual | owner |
| TC-PS-12 | all | Phone + website, Hindi / Punjabi, 130% text | labels translated, nothing overlaps | manual | owner |
