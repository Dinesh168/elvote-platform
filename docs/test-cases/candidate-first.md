# Test cases: candidate first (spec docs/specs/candidate-first.md)

| TC-ID | REQ-ID | Steps | Expected | Type | Result |
|---|---|---|---|---|---|
| TC-CF-1 | A1 | identity() for admin whose name = candidate (different case/spaces) | title = admin name, photo = candidate photo, sub = party | unit | pass |
| TC-CF-2 | A1 | identity() for admin whose name ≠ candidate | photo null (initials), title = admin name | unit | superseded by TC-LP-5 (every admin shows the team photo) |
| TC-CF-3 | V1 | identity() for volunteer, team has candidate + photo | title = candidate, photo = candidate photo, sub = party | unit | pass |
| TC-CF-4 | O3 | identity() volunteer, no candidate, no app name | title = party, sub = null (no repeat) | unit | pass |
| TC-CF-5 | O3 | identity() volunteer, no candidate, app name set | title = app name, sub = party | unit | pass |
| TC-CF-6 | A1 | admin without a name yet | title = party, no empty title | unit | pass |
| TC-CF-7 | A1 | Render BrandCard as admin (AC 50 data) | admin name shown, "Admin · Indian National Congress" and "AC 50 · Kharar" shown, party text appears once, no separate person row | ui | superseded by TC-PS-5 (BrandCard removed) |
| TC-CF-8 | V1 | Render BrandCard as volunteer | candidate name large, party once, assembly, volunteer's own name + "Volunteer" row | ui | superseded by TC-PS-4 |
| TC-CF-9 | V1 | Ballot number set | party line "Indian National Congress · Ballot number 3" | ui | removed (ballot on the candidate card only) |
| TC-CF-10 | A2/V1 | Render TeamBar as volunteer / admin | candidate (vol) or admin name (admin) + party; label "<title>, <party>" | ui | pass |
| TC-CF-11 | V2 | Volunteer Home source | no CandidateBanner on Home | unit | pass |
| TC-CF-12 | A2 | Web 360 px wide, long name, bell + language + sync on | name ends with "…", buttons fully visible, no overlap | manual | owner |
| TC-CF-13 | O3 | AC 151 (no candidate) volunteer header | party name once | manual | owner |
| TC-CF-14 | all | Hindi / Punjabi language | role and assembly labels translated; names as entered | manual | owner |
