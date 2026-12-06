# Test cases: leader photo (spec docs/specs/leader-photo.md)

| TC-ID | REQ-ID | Steps | Expected | Type | Result |
|---|---|---|---|---|---|
| TC-LP-1 | LP1/LP2 | Admin POSTs a PNG to /v1/m/:mid/leader-photo | 200 `{url:/files/<hex>.png}`; the volunteer's look.candidatePhotoUrl = url; audit customer.leader_photo_set | api | pass |
| TC-LP-2 | LP2 | Not an image / > 1 MB / volunteer / other team's admin | not_image / file_too_big / 403 / 403; photo unchanged | api | pass |
| TC-LP-3 | LP2 | Admin DELETEs /v1/m/:mid/leader-photo | look.candidatePhotoUrl null; audit customer.leader_photo_remove | api | pass |
| TC-LP-4 | LP8 | Super-admin uploads kind=photo on the team page | customer.candidatePhotoUrl = url | api | pass |
| TC-LP-5 | LP3 | identity() for an admin whose name ≠ candidate, team photo set | photo = team photo, title = own name | unit | pass |
| TC-LP-6 | LP3 | identity() for an admin, no team photo | photo null, initials of own name | unit | pass |
| TC-LP-7 | LP4 | Admin Profile, team photo set | photo image shown; "Change photo" and "Remove photo" buttons; own name big | ui | pass |
| TC-LP-8 | LP4 | Admin Profile, no photo | initials; "Add photo"; no "Remove photo" | ui | pass |
| TC-LP-9 | LP4 | Tap the photo | full-screen viewer; ✕ closes | ui | pass |
| TC-LP-10 | LP4 | Remove photo | asks first; Cancel keeps it; Remove calls the remove API once | ui | pass |
| TC-LP-11 | LP7 | Volunteer Profile | own name big; "Your leader" group with candidate name; no Change/Remove buttons | ui | pass |
| TC-LP-12 | LP6 | Volunteer taps the header person | leader card with candidate name, party, ballot number, slogan; no navigation | ui | pass |
| TC-LP-13 | LP6 | Volunteer, team without candidate, taps header | opens /me (own Profile) | ui | pass |
| TC-LP-14 | LP3 | Admin taps header person | push /admin/profile | ui | pass |
| TC-LP-15 | LP5 | Admin Settings row / side menu head, photo set | photo image shown | ui | pass |
| TC-LP-16 | LP1 | AC 50 after deploy | Brinder's photo unchanged in header, Profile, slip | manual | owner |
| TC-LP-17 | all | Phone + website, Hindi / Punjabi, 130% text, offline change | translated; nothing overlaps; offline shows "No connection" | manual | owner |
