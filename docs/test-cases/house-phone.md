# Test cases: houses with / without a phone (spec docs/specs/house-phone.md)

| TC-ID | REQ-ID | Steps | Expected | Type |
|---|---|---|---|---|
| TC-HP-1 | H1 | House of 4 voters, 1 with a phone; house of 2 without. | First has a phone, second not. | unit |
| TC-HP-2 | H1 | Tiles in the Houses group with 120 houses, 45 with a phone. | 45 and 75; add up to 120. | unit |
| TC-HP-3 | H2 | Booth tile → house list. | Opens with `hm`; the list filters by `housePhone`. | unit |
| TC-HP-4 | H1 | Production: every booth's stored with-phone houses ≤ houses, and > 0 exactly when the booth has a voter with a phone. | True for all booths. | prod check |
| TC-HP-5 | H3 | Booth list: house 5 (1 of 4 with a number), house 7 (none), house 9 (2 with). Work out the booth page numbers. | Houses with phone 2, without 1, total 3; equals the count of the "with phone" house list. | unit |
| TC-HP-6 | H3 | Booth list with Swing voters (2 with a number, 1 without) and Opposition voters (1 with, 1 without). | Swing with phone 2, Opposition with phone 1 (= their filtered voter lists). | unit |
| TC-HP-7 | H3 | Booth with no numbers; empty booth. | 0 with / all houses without; 0 / 0. | unit |
| TC-HP-8 | H3 | Owner, live site: AC 151 → a booth → "Houses with phone" tile, then tap it. | Tile number = houses in the list it opens. | manual |

## Results (2026-12-06)
- TC-HP-1 … TC-HP-3: **pass** (`src/features/easy/housePhone.test.ts`). App 301/301; tsc and eslint clean. No server change.

## Results (2026-12-07, H3 booth page fix)
- TC-HP-5 … TC-HP-7: **pass** (`src/features/easy/housePhone.test.ts`, written first and seen failing). App 379/379; tsc and eslint clean. No server or data change. TC-HP-8: owner, on the live site.
