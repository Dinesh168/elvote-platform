# Test cases: profile photo + header tap (spec docs/specs/profile-photo.md)

**Status: WITHDRAWN (owner 2026-12-06).** Personal profile photo removed and `users.photo_url` dropped (migration 018). These cases no longer apply; the team leader photo will get its own spec.

| TC-ID | REQ-ID | Steps | Expected | Type | Result |
|---|---|---|---|---|---|
| TC-PP-1 | B1 | Volunteer uploads a PNG to POST /v1/me/photo | 200, url /files/<32 hex>.png, file exists, GET /v1/me user.photoUrl = url | api | pass |
| TC-PP-2 | B1 | Upload text file / 2.5 MB file / no file | 414 not_image / file_too_big / file_missing; photoUrl unchanged | api | pass |
| TC-PP-3 | B1 | Upload a second photo | photoUrl = new url, old file deleted | api | pass |
| TC-PP-4 | B1 | DELETE /v1/me/photo | ok, photoUrl null, file deleted | api | pass |
| TC-PP-5 | B2 | Admin of the volunteer's team reads team / me | admin's /v1/me has only the admin's own photoUrl; no route returns the volunteer's photo | api | pass |
| TC-PP-6 | B1 | No token | 401 | api | pass |
| TC-PP-7 | B2 | Erase an account with a photo | photo_url null, file deleted | api | pass |
| TC-PP-8 | B1 | Audit after set / remove | profile.photo_set, profile.photo_remove rows for the user | api | pass |
| TC-PP-9 | P3 | identity(): admin with own photo | own photo wins over candidate photo | unit | pass |
| TC-PP-10 | P3 | identity(): volunteer with own photo | header still shows the candidate photo | unit | pass |
| TC-PP-11 | H1 | Tap header person as admin / volunteer | push /admin/profile / /me | ui | pass |
| TC-PP-12 | P1/P2 | ProfilePhoto: no photo → initials + "Add photo"; with photo → tap opens full-screen viewer, ✕ closes; Remove asks first | as described | ui | pass |
| TC-PP-13 | P1 | Phone: choose a big gallery picture | shrunk, uploads, shows; reopen app → still there | manual | owner |
| TC-PP-14 | P1 | Website: pick a file | shows, saved | manual | owner |
| TC-PP-15 | P1 | Offline change | "No connection", nothing changes | manual | owner |
| TC-PP-16 | all | Hindi / Punjabi | buttons translated | manual | owner |
