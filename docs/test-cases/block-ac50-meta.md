# Test cases: Block grouping + AC 50 metadata
Spec `docs/specs/block-ac50-meta.md`. Server: `backend-v2/test/99zzzzzzzzz-block.test.ts`. App: `src/features/easy/block.test.ts`.

| TC-ID | REQ | Steps | Expected | Type | Result |
|---|---|---|---|---|---|
| TC-BK-1 | K1 | Set block on 2 booths; GET booth-stats?block=X | only those 2 booths; rows carry block/blockLocal/areaLocal | api | |
| TC-BK-2 | K1 | GET dashboard?block=X | totals = sum of those booths | api | |
| TC-BK-3 | K2 | groupsOf(rows,'block') with Punjabi on | Punjabi names, booth counts, key = English | unit | |
| TC-BK-4 | K2 | scopeFromParams view=block | view block kept | unit | |
| TC-MT-1 | M2 | planBoothMeta with a booth not in DB / duplicate / bad lat / unknown block / Punjabi name differs | throws, lists every problem | unit | |
| TC-MT-2 | M1 | planBoothMeta on matching data | changes only the differing fields | unit | |
| TC-MT-3 | M3 | plan after apply | 0 changes | api | |
| TC-MT-4 | M3 | Production after apply: export vs Excel | 0 differences | manual | |
