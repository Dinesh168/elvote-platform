# Google Maps for the booth map  (REQ G1–G3) · status: built

## Goal
Owner 2026-12-06: use Google Maps instead of the Leaflet map, with the same functions, without disturbing anything.

## Decisions
1. If Google Maps cannot load (no key, no network to Google, key refused, quota), the page switches by itself to the
   Leaflet map and replays what it was showing.
2. Satellite = Google hybrid (imagery with road and place names).
3. App (WebView) and website (iframe) both use it.

## Requirements
- G1 Same page, same messages (set / focus / fit / boundary / me / pick / layer → ready / tap / picked); the admin Map
  screen is unchanged. Pins: numbered, coloured, selected ring; groups below zoom 16 coloured by votes (same rule);
  tap a group zooms in; outline drawn and included in Fit; my location blue dot; tap-to-place; street / satellite.
  Business / transit icons hidden so pins stay readable.
- G2 Key: EXPO_PUBLIC_GOOGLE_MAPS_KEY in the build settings (.env.prod, not committed; not in code). Browser key restricted
  by the owner to the website, elvote.local (app map page) and localhost, and to the Maps JavaScript API only.
- G3 Fallback: gm_authFailure, script error or 12 s without Google → Leaflet (still loaded only from pinned files, SRI).

## Verified
Headless Chrome on localhost with the real key: Google map, pins, groups and outline drawn; a broken key falls back to the
Leaflet map with the pins.
