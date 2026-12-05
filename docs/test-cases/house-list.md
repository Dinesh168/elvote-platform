# Test cases: house list (spec docs/specs/house-list.md)

| TC-ID | REQ-ID | Steps | Expected | Type |
|---|---|---|---|---|
| TC-HL-1 | H1, H2 | houseSections on houses 12 (S.No 5, 6) and 3 (S.No 9), default sort | band 12·2, v5, v6, band 3·1, v9 | unit |
| TC-HL-2 | H2 | sortHouses 'sno' vs 'house' | first-serial order vs house-number order | unit |
| TC-HL-3 | H1 | Houses view on a phone: tap a voter row | card opens; group buttons work | manual |
