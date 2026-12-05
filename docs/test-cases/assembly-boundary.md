# Test cases: assembly boundary (spec docs/specs/assembly-boundary.md)

| TC-ID | REQ-ID | Steps | Expected | Type |
|---|---|---|---|---|
| TC-AB-1 | B1 | Super-admin uploads a 2-AC PB FeatureCollection | 200 `{ acs: [50, 66] }`; list shows both | api |
| TC-AB-2 | B1 | Upload again with AC 66 changed | AC 66 replaced, AC 50 kept | api |
| TC-AB-3 | B1 | Not JSON; no features; AC_NO missing; Point geometry; coords outside India | 422 `invalid_geojson` each | api |
| TC-AB-4 | B1 | Admin / volunteer call upload | 403 | api |
| TC-AB-5 | B2 | Amit (AC 66 team) GET boundary | AC 66 geometry only | api |
| TC-AB-6 | B2 | Amit's AC 50 team | AC 50 geometry | api |
| TC-AB-7 | B2 | Suresh (volunteer) | 403 | api |
| TC-AB-8 | B2 | HR AC 12 admin (none loaded) | 404 `no_boundary` | api |
| TC-AB-9 | B2 | Super-admin inside team AC 66 | AC 66 | api |
| TC-AB-10 | M1 | map page HTML handles `boundary` message | outline layer drawn, fit includes it | unit |
| TC-AB-11 | M1 | Real UP file uploaded locally; BJP AC 361 admin map on web | Ballia Nagar outline; screenshot | manual (web) |
