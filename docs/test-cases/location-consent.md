# Test cases: location only for polling day (spec docs/specs/location-consent.md)

| TC-ID | REQ-ID | Steps | Expected | Type |
|---|---|---|---|---|
| TC-LC-1 | L1 | app.json expo-location texts | both equal the owner's text | unit |
| TC-LC-2 | L1 | en/hi/pa `pd.gateWhy` | owner's text (en), translated hi/pa | unit |
| TC-LC-3 | L2 | scan src for location permission / position calls | only features/pollingDay/tracker.ts | unit |
| TC-LC-4 | L2 | issues API has no lat/lng | POST with lat ignored/refused; no column | api |
| TC-LC-5 | L1 | Android: polling-day page on a fresh install | explainer text, then system pop-up | manual (Android) |
