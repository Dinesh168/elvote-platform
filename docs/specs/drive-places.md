# Tasks by place without duplicates + surname page  (REQ D1–D3, S1) · status: built (manual check pending)

Owner requests 2026-12-05; owner "confirm" (decisions: block duplicates and leave covered booths out; different task types on one booth allowed; surname page counts only; test + deploy) and "after deploy make sure no data is affected on the production DB".

## D1 Where: five options, several picks

- New task → Where: Whole assembly · Zones · Blocks · Areas · Booths (only kinds this assembly has, as on Trend); for the last four a checkbox list (search, Select all) to tick several. One kind per task.
- `POST /v1/m/:mid/drives` accepts `scope: all | zones | blocks | areas | booths` with `zoneIds` (incl. "none" = booths in no zone), `blocks`, `areas` or `booths`. `GET /v1/m/:mid/places` → the picker lists (zones, blocks, areas, booths).

## D2 What a task keeps

- Zones / blocks / areas / booths are turned into booths when the task is saved (drive_scope booth rows), so later zone or booth-data changes don't empty it (fixes BUG-122 for new tasks).
- New columns `drives.scope_kind` and `drives.scope_names` (state migration 022, additive, existing rows unchanged) remember what was picked; the task list shows e.g. "Blocks: Ghanoli, Nuhon".
- Whole assembly with nothing left out stays `scope = 'all'` (new booths join automatically).

## D3 No duplicates

- Within a task each booth counts once.
- Across tasks: booths already in a running task of the same type (same kind; for "Other" the same name, ignoring case) with overlapping dates are left out; the answer lists them (`leftOut`); if nothing is left → 409 `already_covered`. Checked on the server under a per-assembly lock (two admins at once are safe).
- `GET /v1/m/:mid/drives/covered?kind=&customName=&startsOn=&endsOn=` → `{ booths: [{ no, task, endsOn }] }` so the form greys covered booths ("already in Women outreach, till 10 Dec") and says "N booths already have this task — left out".
- Different task types on one booth are allowed.

## S1 Surname opens its own page

- Admin Surnames → tap a surname → page `/admin/surname` (Dashboard stack) with the total and its count in each booth of the chosen place (counts only). Back returns to the list as it was (Show, ticks, search, sort, scroll). The pop-up sheet is removed.

## Non-functional

- Migration 022 additive (nullable / defaulted columns, no row changes); backup + rehearsal before production; after the deploy, read-only row counts and table fingerprints before / after prove no data changed. Text in en / hi / pa.
