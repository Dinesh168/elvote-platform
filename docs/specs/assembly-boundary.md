# Assembly boundary on the admin map  (REQ M1, B1–B2) · status: built (local) 2026-11-29

## Goal
Owner 2026-11-29: show the outline of the logged-in team's own assembly constituency on the map.
Source: `up_assembly_constituencies.geojson` (403 UP ACs; properties AC_NO, AC_NAME, DIST_NAME, PC_NO, PC_NAME; CRS84 lng/lat).

## Users & entry points
| Who | Where |
|---|---|
| Admin (and super-admin inside a team) | Map tab: the team's assembly outline under the booth pins. |
| Super-admin | Platform → **Assembly boundaries**: pick state, choose a .geojson file, Upload; list of loaded ACs. |
| Volunteer | Nothing (owner decision 2: assembly level only). |

## Requirements
### M1 Outline on the admin map
- Behaviour: when the map opens, the team's AC outline is drawn (brand colour line, light fill, not tappable). "Fit"
  shows the whole assembly when it has an outline. No outline loaded → the map works as before, no message.
- Acceptance: AAP AC 50 / BJP UP AC 361 admin sees only their own AC outline; never another AC's.

### B1 Super-admin upload (decision 1)
- `POST /v1/admin/boundaries { stateCode, geojson }` (text, ≤ 25 MB). Each feature needs `AC_NO` (1–999) and a Polygon /
  MultiPolygon with coordinates inside India (lng 68–98, lat 6–38). Each AC in the file replaces its stored outline; ACs
  not in the file are kept. Invalid file → 422 `invalid_geojson` with the first problem. Audit `boundaries.upload`.
- `GET /v1/admin/boundaries?state=` → `{ items: [{ acNo, name, points, loadedAt }] }`.
### B2 Team read
- `GET /v1/m/:mid/boundary` (admin only) → `{ acNo, name, geometry }` for the team's own AC only; 404 `no_boundary`
  when none. Volunteers → 403.

## Data
- state migration 013: `ac_boundaries (ac_no smallint PK, name text, geometry jsonb, points int, loaded_by uuid, loaded_at timestamptz)`.
  Public map data (no party column, no RLS). Not linked to `assembly_constituencies` (outlines may arrive before rolls).

## Non-functional
- Payload: one AC only (~5–15 KB), never the whole state file; `cache-control: private, max-age=86400`.
- Validation server-side (no trust in the file); bound SQL; super-admin only for upload; strings en/hi/pa.

## Out of scope
Zone / booth / village boundaries, volunteer map, simplification of shapes, PC (Lok Sabha) outlines.

## Loaded data (2026-11-29)
- **PB (production):** 117 ACs from DataMeet `maps/assembly-constituencies/India_AC` (scraped from ECI; CC BY 2.5 India),
  converted locally; copy + source note in `D:\Personal\projects\Elvote-data\boundaries\`. Check against AC 03 booths:
  128/171 inside, 32 of the 43 outside within 1 km (known shift in the source); booths 1–4, 13, 14, 100, 106, 130, 146, 147
  are 2–16 km outside → their uploaded GPS points look wrong (owner to check).
- **UP:** owner's `up_assembly_constituencies.geojson` validated (403 ACs), not loaded yet.
## Known gaps
- CC BY attribution ("Boundaries: DataMeet, CC BY 2.5 IN") is not yet shown on the map (next app update).
