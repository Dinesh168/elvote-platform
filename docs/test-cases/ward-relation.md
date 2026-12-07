# Test cases: Chandigarh wards + relation labels (spec docs/specs/ward-relation.md)

| TC-ID | REQ-ID | Steps | Expected | Type |
|---|---|---|---|---|
| TC-WR-1 | R1 | checkRow with relation Father, S/o, D/o, पिता, ਪਿਤਾ, '' , xyz | F | unit (server) |
| TC-WR-2 | R1 | Husband, Wife, spouse, W/o, H, पति, पत्नी, ਪਤੀ, ਪਤਨੀ | H | unit (server) |
| TC-WR-3 | R1 | Mother, M/o, माता, ਮਾਤਾ → M; Other, others, O, अन्य, ਹੋਰ → O | as stated | unit (server) |
| TC-WR-4 | R2, R3 | rel(H, M) / rel(H, F) / rel(O, M) / rel(F, F) / rel(M, M) | H/o / W/o / Rel / D/o / S/o | unit (server) |
| TC-WR-5 | R2, R3 | App relText for S/o, W/o, D/o, H/o, Rel in en / hi / pa; unknown value | words as in spec; unknown → S/o | unit (app) |
| TC-WR-6 | W1, W4 | /v1/me for a PB member and a CH-coded state | unit 'ac' for PB; unitOf('CH') = 'ward'; any other code 'ac' | api |
| TC-WR-7 | W1 | applyUnit('ward') then t('admin.acTitle', {no: 28, name: 'Maloya'}) in en / hi / pa | Ward 28 · Maloya / वार्ड 28 · Maloya / ਵਾਰਡ 28 · Maloya | unit (app) |
| TC-WR-8 | W2 | applyUnit('ward') → applyUnit('ac'): every key equals the shipped en / hi / pa files; with 'ac' from the start no key changes | identical | unit (app) |
| TC-WR-9 | W1 | Ward override files: only keys that exist in the base files, same {{placeholders}}, all three languages have the same keys | as stated | unit (app) |
| TC-WR-10 | W1 | App session: active membership unit 'ward' (admin mode) → ward texts; platform mode or unit 'ac' → assembly texts | as stated | ui |
| TC-WR-11 | W3 | Booth not in a ward team's list | message says "ward" | unit (server) |
| TC-WR-12 | R1 | Ward 28 file converted header-only, run through checkRow | 27,281 ok rows, 0 errors; relation F 16,979 / H 10,018 / M 266 / O 18 | unit (local, file not committed) |
| TC-WR-13 | C1 | Production: CH database created, states / shards rows, API reload | health 200; PB / UP fingerprint identical; CH listed | manual (deploy) |
| TC-WR-14 | C2 | Production load of Ward 28 | job done, 27,281 voters, 30 booths with lat/lng, 0 errors, 0 held | manual (deploy) |
| TC-WR-15 | all | Owner: Ward 28 team on the phone: "Ward 28 · Maloya", "Whole ward"; a husband shows H/o; a Punjab team still says AC | as stated | manual |

## Results (2026-12-08)
- TC-WR-1 … 4, 6, 11: **pass** (`backend-v2/test/99zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzz-ward-relation.test.ts`, written first; 5 of 6 failed before the code). Server 454/454.
- TC-WR-5, 7 … 10: **pass** (`src/features/voters/rel.test.ts`, `src/i18n/unit.test.ts`, written first; both failed before the code). App 407/407 (one run had a one-off "failed to run" in sideMenu; passes alone and on rerun). tsc clean (app + server).
- TC-WR-12: **pass** on the owner's PC: the Ward 28 file, header renamed only, through the upload's own row checks: 27,281 ok, 0 errors; relation F 16,979 / H 10,018 / M 266 / O 18; gender F 12,947 / M 14,333 / T 1; 30 booths, all with location.
- TC-WR-13 … 15: at deploy / owner.
