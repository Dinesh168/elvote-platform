# Test cases: Trend booths (spec docs/specs/trend-booths.md)

| TC-ID | REQ-ID | Steps | Expected | Type |
|---|---|---|---|---|
| TC-TB-1 | R1, R2 | Upload 2022 results (101, 112, 113); GET trend level=assembly (own party JVP). | `booths` has every booth with results (= places.booths), with ours / margin; strengths S, S, M. | api |
| TC-TB-2 | R3 | Same with party=INC and party=SAD. | INC M, S, S; SAD W, W, W. | api |
| TC-TB-3 | R3 | Admin sets booth 113 to Weak on the Map. | Own party: 113 = W; INC: 113 still S. | api |
| TC-TB-4 | R1, R3 | `bottomRows` / `strengthCounts`. | Whole assembly uses booths (falls back to children on an older server); other levels keep children; counts add up. | unit |
| TC-TB-5 | R1, R3 | Web: Trend → Whole assembly → tap Weak; change party. | Booth list filtered; counts change; chips back to All. | manual |
