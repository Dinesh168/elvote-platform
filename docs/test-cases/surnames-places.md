# Test cases: surnames by place (spec docs/specs/surnames-places.md)

| TC-ID | REQ-ID | Steps | Expected | Type |
|---|---|---|---|---|
| TC-SP-1 | O1 | `surnameOf` on "Gurpreet Singh Sandhu", "Dinesh", "Ramesh K.", "123 ##", "", "RAMESH KUMAR", "ramesh  kumar ". | Sandhu, null, null, null, null, Kumar, Kumar. | unit |
| TC-SP-2 | O1, decision 4 | Volunteer `surnames()` with one-word and junk names. | They form one "No surname" row (surname `null`), last; others grouped with merged capitals. | unit |
| TC-SP-3 | O1, B1 | Insert test voters "Zqtest Alpha Surnamex", "Beta SURNAMEX", "Onlyone", "Zz 9" in booth 113; GET `/surnames?kind=booth&keys=113`. | "Surnamex" counts 2; "Onlyone" is not a surname; `noSurname.total` ≥ 2. | api |
| TC-SP-4 | A1, B1 | Same with `kind=booth&keys=112&keys=113` vs `keys=112`. | The test voters (booth 113) are counted only when 113 is picked; `voters` = sum of both booths. | api |
| TC-SP-5 | B1 | `places` in the response. | zones (team's), blocks, areas and booths lists; booths have key = part number. | api |
| TC-SP-6 | A3, B1 | GET `/surnames/booths?surname=Surnamex&kind=booth&keys=112&keys=113`; and `none=1`. | One booth row (113) with total 2; booth totals add up to the list count; none=1 total = `noSurname.total`. | api |
| TC-SP-7 | B1 | Old `?booth=113` call; volunteer calling the endpoint; bad kind. | Works as `kind=booth&keys=113`; 403; 422. | api |
| TC-SP-8 | B1 (privacy) | Inspect both answers. | No voter names (other than the surname word) or EPIC numbers. | api |
| TC-SP-9 | A1/A2/A3 | Web phone width: Show = Booth, tick 2 booths, tap a surname, tap No surname. | List updates; sheet lists booths with counts adding up; No surname last. | manual |
| TC-SP-10 | NFR | Hindi / Punjabi, 130 % font, offline. | Translated; nothing cut off; offline state with Retry. | manual |

## Results (2026-12-05)

- TC-SP-1, TC-SP-2: **pass** (`src/features/voters/surnames.test.ts`). Older tests TC-V4-3 and TC-VSE-1 updated to the new rule (one-word name → No surname), as the owner decided.
- TC-SP-3 … TC-SP-8: **pass** (`backend-v2/test/99zzzzzzzzzzzzzzzz-surnames-places.test.ts`); full backend suite 388/388; full app suite 276/276; `tsc` and eslint clean.
- TC-SP-9, TC-SP-10 (manual web / Android, languages, offline): **not yet done**.
