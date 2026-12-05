# Test cases: voter WhatsApp, Send voter slip, admin My location, booth-page issue

| TC-ID | REQ-ID | Steps | Expected | Type |
|---|---|---|---|---|
| TC-WM-1 | W1 | waChat('9876543210'); waChat('12345'); masked | `https://wa.me/919876543210`; null; null | unit |
| TC-WM-2 | W1 | open card of voter with number; phones denied | WhatsApp button shown; hidden when denied | unit (RNTL) |
| TC-WM-3 | W2 | en/hi/pa label of the slip button | Send voter slip / मतदाता पर्ची भेजें / ਵੋਟਰ ਪਰਚੀ ਭੇਜੋ | unit |
| TC-WM-4 | M1 | map page handles `me` message | blue dot drawn, map centres | unit |
| TC-WM-5 | M1 | scan src for location calls | only pollingDay/tracker.ts and map/myLocation.ts | unit |
| TC-WM-6 | M1 | app.json permission texts | the 2026-12-01 combined text | unit |
| TC-WM-7 | M1 | phone: tap My location first time → message → allow | blue dot at my position | manual |
| TC-BI-1 | I1 | issueRouteParams({booth:'12', new:'1'}) | { booth: 12, openNew: true }; bad input → nothing | unit |
| TC-BI-2 | I1 | admin booth page → Report issue | Issues form open with that booth | manual |
