# Test cases: Google Maps (spec docs/specs/google-map.md)

| TC-ID | REQ | Steps | Expected | Type | Result |
|---|---|---|---|---|---|
| TC-GM-1 | G1/G3 | Page with a key | loads Google; fallback wired; inline code parses | unit | ✅ |
| TC-GM-2 | G1 | Page without / with a bad key | Leaflet only, as before | unit | ✅ |
| TC-GM-3 | G2 | Both map frames | pass the key from the build settings | unit | ✅ |
| TC-GM-4 | G1 | Headless Chrome, real key, 40 sample booths | Google map, pins, groups, outline | manual | ✅ |
| TC-GM-5 | G3 | Headless Chrome, broken key | Leaflet map with the pins | manual | ✅ |
| TC-GM-6 | all | Owner: phone and website Map, street / satellite, tap a booth, place a booth | as today, on Google | manual | pending owner |
