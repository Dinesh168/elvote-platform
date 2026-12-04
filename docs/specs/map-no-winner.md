# Map: remove "Who won"  (REQ R1) · status: built, released 2026-12-04 (OTA d48ae5e7)

Owner request 2026-12-04 ("remove who won on map"), confirmed with defaults.

## Requirement
### R1 No "Who won" colour mode on the map
- Map colour buttons: Contacted · Strength · Last result · Volunteers · Meetings. "Who won" (booths in the winning
  party's colour) is removed. "Last result" (won / close / lost) stays.
- AC: Given an admin opens the Map, Then there is no "Who won" button and the map opens on Last result as before.

## Change
App only: `src/features/map/modes.ts` (the mode list), `src/app/admin/map.tsx`. No server or data change; the server
still sends party colours (used by Trend). The `bmap.mode.winner` string is left (unused) so older builds keep working.

## Release
Tests → OTA + website straight away (owner, decision 2).
