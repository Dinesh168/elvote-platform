# Test cases: Trend multi-select (spec trend-multi.md)

| TC-ID | REQ | Steps | Expected | Type | Result |
|---|---|---|---|---|---|
| TC-TM2-1 | Z1 | Make a zone with booths 101 and 112; open the assembly trend, then the zone trend | Zone list has the zone and "No zone"; the zone trend lists 101 and 112 | api | ✅ |
| TC-TM2-2 | T2 | `keys=112&keys=113` | Booths 112 and 113; name "112, 113"; combined share 36.2%; no To win | api | ✅ |
| TC-TM2-3 | T2 | Two blocks | Booths of both blocks; name "Multi A, Multi B" | api | ✅ |
| TC-TM2-4 | T2/Z1 | A zone plus "none" | Union of both | api | ✅ |
| TC-TM2-5 | T3 | `keys=112` only; `keys=999`; block with no key | Single booth with To win; 404; 422 | api | ✅ |
| TC-TM2-6 | T1 | App: Show = Booth, tick 3 booths, Done | Title "3 places: …", combined result, no booth buttons | manual | after OTA |
| TC-TM2-7 | S3 | Assembly trend: compare `places.booths[].strength` with `/map` for booths 101, 112 and 113 | Same S/M/W as the Map | api | ✅ |
| TC-TM2-8 | S1 | App: Show = Booth, tap "Weak N" | Every weak booth ticked; title "Weak booths (N)"; combined result | manual | after OTA |
| TC-TM2-9 | S2 | App: any booth list, tap Moderate | Only moderate booths listed; dots and labels match the Map | manual | after OTA |
| TC-MS-1 | T1 | MultiSelect with 5 and 12 options: tick 1, 4, 5 | Value [1, 4, 5] (adds, never replaces) | unit | ✅ |
| TC-TM2-10 | P1 | Assembly trend with `party=INC` | Booth 113 (INC 58 %) → S; 101 (INC 27 %) → M; with the team party → the same as the Map | api | |
| TC-TM2-11 | P1 | Admin sets booth 101 to W on the Map | Team party → W; `party=INC` → INC's own share rule (not W) | api | |
| TC-TM2-12 | P2 | Block / zone / combined trends | `strength` on the place and on each child row, from the summed share | api | |
| TC-TM2-13 | P3/P4 | App: switch party chip | Chip counts, row dots and the top-card strength change | manual | |
