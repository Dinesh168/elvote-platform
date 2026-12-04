# Block grouping + AC 50 booth metadata from Excel  (REQ K1–K4, M1–M3) · status: confirmed 2026-12-03

## Goal
Owner 2026-12-03: a new place level **Block** (a separate group of booths, like Area), and Punjab assembly 50 booth data made to
match `AC50_part_area_ps_geo.xlsx` exactly: polling station name, area, block, lat/long.

## Requirements
- **K1** `booths.block`, `booths.block_local`, `booths.area_local` (state migration 017). Booth-stats rows return `block`,
  `blockLocal`, `areaLocal`; booth-stats and dashboard accept `block=` like `area=`.
- **K2** Admin Dashboard switch **Zone · Block · Area** (Block shows when any booth has a block); pick a block → its numbers,
  booths, place page, reports, the "All booths" page by Block. Names in Punjabi when the app is in Punjabi (fallback English).
- **K3** Block names (owner): Nurpur Bedi ਨੂਰਪੁਰ ਬੇਦੀ · Pukhrali ਪੁਖਰਾਲੀ · MC Rupnagar ਐਮ. ਸੀ. ਰੂਪਨਗਰ · Ghanoli ਘਨੌਲੀ.
- **K4** Volunteers: no area/zone/block is shown to volunteers today, so nothing changes for them.
- **M1** Script `backend-v2/scripts/booth-meta.ts --state PB --ac 50 --file x.xlsx [--apply]`. Match key: assembly + booth number.
  Columns: polling station number → part_no; polling station name en → name; polling station name → name_local; area_en → area;
  area → area_local; block → block (+ block_local from K3); PS latitude/longitude → lat/lng (location_source 'upload').
- **M2** Safety: refuse (change nothing) on any wrong assembly, unknown or duplicate booth, blank value, lat outside 29–33 /
  lng outside 73–78, unknown block, or a Punjabi name that differs from the current one. Dry run prints every change; apply
  writes old values to a CSV backup first and runs in one transaction; booths not in the file are not touched.
- **M3** After apply a second dry run must show 0 changes.

## Effects owner accepted
Area for AC 50 becomes the village (152 groups, many with one booth); the wider grouping is Block (4). 108 booth locations
move (81 by > 1 km; the file's points are all inside the assembly boundary, production had booth 164 ~72 km away); 2 get
a location for the first time (235, 236). English names change case only (PLATA → Plata).
