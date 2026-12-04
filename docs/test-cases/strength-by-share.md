# Test cases: strength by vote share + AC 03 load

| TC-ID | REQ-ID | Steps | Expected | Type |
|---|---|---|---|---|
| TC-SS-1 ✅ | B1 | autoStrength: 41 %, 40 %, 20 %, 19.9 %, 40.1 %, 0 % | S, M, M, W, S, W | unit |
| TC-SS-2 ✅ | B1 | no party; 2017 then 2022 | none; 2022 wins | unit |
| TC-SS-3 ✅ | D1 | house number of 31 characters | cut to 30, merge succeeds | unit |
| TC-RD-4 ✅ | B1 | booth 112 (45.7 %), 113 (25 %) via API | S, M | api |
| TC-MR-1 ✅ | B1 | margin 2000 | strength unchanged | api |
| TC-SS-4 ✅ | D1–D2 | local load AC 03 | 144,204 voters, 171 booths with GPS, Punjabi names on all, 171 results | manual (local) |
| TC-SS-5 ✅ | B1 | AC 03 strength per party (local) | INC 29/120/22, BJP 82/86/3, AAP 17/122/32 | manual (local) |
| TC-SS-6 | D3 | live: backup, deploy backend, upload roll + results | same counts as local | manual (live, owner's go) |
