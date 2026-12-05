# Test cases: houses with / without a phone (spec docs/specs/house-phone.md)

| TC-ID | REQ-ID | Steps | Expected | Type |
|---|---|---|---|---|
| TC-HP-1 | H1 | House of 4 voters, 1 with a phone; house of 2 without. | First has a phone, second not. | unit |
| TC-HP-2 | H1 | Tiles in the Houses group with 120 houses, 45 with a phone. | 45 and 75; add up to 120. | unit |
| TC-HP-3 | H2 | Booth tile → house list. | Opens with `hm`; the list filters by `housePhone`. | unit |
| TC-HP-4 | H1 | Production: every booth's stored with-phone houses ≤ houses, and > 0 exactly when the booth has a voter with a phone. | True for all booths. | prod check |

## Results (2026-12-06)
- TC-HP-1 … TC-HP-3: **pass** (`src/features/easy/housePhone.test.ts`). App 301/301; tsc and eslint clean. No server change.
