# Voter WhatsApp button, "Send voter slip", admin My location  (REQ W1, W2, M1) · status: built 2026-12-01 (OTA e5b650df)

## W1 WhatsApp the voter
- Open voter card, action row (next to Call / slip): **WhatsApp** (WhatsApp icon + word). Opens `https://wa.me/91<number>`
  (the voter's chat, no text, no slip). Shown only with a valid 10-digit mobile and when the person's phone access is on
  (`deny phones` hides it, like Call numbers are masked).
## W2 Slip button renamed
- Voter card slip button label: **"Send voter slip"** (hi "मतदाता पर्ची भेजें", pa "ਵੋਟਰ ਪਰਚੀ ਭੇਜੋ"). Behaviour unchanged.
## M1 My location on the admin map (owner decision 1 = option a, 2026-12-01)
- Admin Map: **My location** button (locate icon). First time (permission not yet given): an in-app message explains
  *"ELVOTE uses your location only to show where you are on this map. It is read when you tap My location, never in the
  background, and it is not saved or sent anywhere."* → Continue / Not now → the phone's own pop-up (foreground only).
- Granted → blue dot (Google-Maps style) at the admin's position and the map centres on it; a short note under the map says
  the location is shown only on this phone. Each tap reads the position once (no watching, no server call).
- Denied → message "Location permission is off. Allow it in phone settings." No retry loop.
- Phone permission text (app.json, needs a **new native build**; spec location-consent L1 updated by owner 2026-12-01):
  *"ELVOTE uses your location only to verify your presence at your assigned polling station on polling day, and to show
  an admin where they are on the map when they tap My location. Your location is not used for routine field activities or
  advertising purposes."* The volunteer polling-day screen keeps the owner's 2026-11-29 text.
- Location is read only in `features/pollingDay/tracker.ts` (polling day) and `features/map/myLocation.ts` (this).

## Non-functional
No location stored or sent for M1; strings en/hi/pa; buttons icon + word, 48 px. Over the air (app.json text: next build).
