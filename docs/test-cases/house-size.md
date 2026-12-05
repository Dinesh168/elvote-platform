# Test cases: houses by size, NA family groups
Spec: `docs/specs/house-size.md`. Server tests: `backend-v2/test/99zzzzzzzz-house-size.test.ts` (+ `houseKeys` unit).
App tests: `src/features/easy/houseSize.test.ts`. The same vectors run on both sides (same rule).

| TC-ID | REQ | Steps | Expected | Type | Result |
|---|---|---|---|---|---|
| TC-HS-1 | O1 | `isMissingHouse` on `'' . .. - , ਨਾ ਸ਼ਾਮਪੁਰਾ 0 00 0/0 ੦ ०` | all true | unit | |
| TC-HS-2 | O1 | `isMissingHouse` on `12 12/3 A-45 ਮਕਾਨ ਨੰ 99 १२ ੧੨ 0-5` | all false | unit | |
| TC-HS-3 | O1b | 12 voters, one section, house `0`, families 5/4/3 linked by father/husband | NA-01 (5), NA-02 (4), NA-03 (3) | unit | |
| TC-HS-4 | O1b | Same father name in two sections | two different NA groups | unit | |
| TC-HS-5 | O1b | Missing voter with no match | own NA group of 1 | unit | |
| TC-HS-6 | O1b | Real-number voters | keep their number; never in an NA group; NA numbering skips them | unit | |
| TC-HS-7 | Bands | Houses of 11, 5, 9, 3, 4, 2, 1 | 10+:1, 5–9:2, 3–4:2, 1–2:2 | unit | |
| TC-HS-8 | O1b | Names differ only by case / extra spaces | linked | unit | |
| TC-HS-9 | B1 | Booth with 10 voters house `0` (2 families of 6 and 4) + 3 voters house `7`; recompute | `houses` 3, `houses_l` 1, `houses_m` 2, `houses_xl` 0, `houses_s` 0 | api | |
| TC-HS-10 | B1 | GET booth-stats / dashboard | `housesXl/L/M/S` present, match the booth | api | |
| TC-HS-11 | B1 | Migration 016 on a DB with stats rows | 4 columns default 0; every booth marked dirty | api | |
| TC-HS-12 | A1 | Dashboard → Houses by size → tap 5–9 | booths ranked by count, most first; tap booth → Houses list filtered 5–9 | manual | |
| TC-HS-13 | V1 | Voter list → Filter → House size 3–4 | only voters of 3–4 houses; pill removable | unit + manual | |
| TC-HS-14 | V1 | Where bar house picker in a booth with `0` houses | shows NA-01 …, no "0" house of everyone, no names | manual | |
| TC-HS-15 | V1 | Volunteer Houses list | NA-xx headings, filter by size works | manual | |
