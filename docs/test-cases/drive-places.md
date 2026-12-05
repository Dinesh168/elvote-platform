# Test cases: tasks by place + surname page (spec docs/specs/drive-places.md)

| TC-ID | REQ-ID | Steps | Expected | Type |
|---|---|---|---|---|
| TC-DP-1 | D1, D2 | Create a task for two blocks. | Booths = those blocks' booths; GET /drives shows scopeKind 'blocks', scopeNames = the two blocks. | api |
| TC-DP-2 | D1 | Areas picked with different capitals / spaces. | Same booths as the exact names. | api |
| TC-DP-3 | D3 | Women 112+113, then Women 113+101 (overlapping dates). | Second: 200, leftOut [113], booths [101]. | api |
| TC-DP-4 | D3 | Women 113 again (overlapping). | 409 already_covered. | api |
| TC-DP-5 | D3 | Young voters on 113 (overlapping); Women on 113 for later, non-overlapping dates. | Both allowed. | api |
| TC-DP-6 | D3 | GET /drives/covered for Women and those dates. | 101, 112, 113 listed with the task name. | api |
| TC-DP-7 | D2 | Migration 022 on existing rows. | Old drives keep scope; scope_kind NULL, scope_names {}. | api |
| TC-DP-8 | D1 | GET /places. | zones, blocks, areas, booths lists. | api |
| TC-DP-9 | S1 | Surnames source; surname page route. | Rows push /admin/surname (no Sheet); page exists in the Dashboard stack. | unit |
| TC-DP-10 | D1, D3 | `leftOut(picked, covered)` helper. | Returns covered booths in the pick; keeps order. | unit |
| TC-DP-11 | all | Production: row counts + fingerprints of every table before / after the deploy. | Identical (only drives gains two empty columns). | prod check |
| TC-DP-12 | all | Manual: create tasks on web / phone; surname page Back. | As specified. | manual |

## Results (2026-12-05)
- TC-DP-1 … TC-DP-8: **pass** (`backend-v2/test/99zzzzzzzzzzzzzzzzzzzzz-drive-places.test.ts`); TC-DP-9, TC-DP-10: **pass** (`src/features/tasks/drivePlaces.test.ts`).
  Older tests changed to a task type the sample data does not already run (TC-B9-1, TC-VS-7, TC-TN-1), because the new duplicate rule correctly refuses overlapping Women tasks. Server 405/405, app 298/298.
- TC-DP-11 production: read-only fingerprint of all 83 tables (692,619 rows) before and after the deploy — 81 identical; the only change is one `schema_migrations` row per state DB (022 applied). `drives` rows identical on their original columns; the two new columns are empty for every old task.
- TC-DP-12 (manual): **pending**.
