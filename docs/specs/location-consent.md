# Location only for polling-day presence  (REQ L1–L2) · status: draft → confirmed 2026-11-29

## Goal
Owner 2026-11-29: when the app asks for location it must say, and do, exactly this:
> ELVOTE requires access to your location solely to verify your presence at your assigned polling station on polling day.
> Your location is not used for routine field activities or advertising purposes.

## Requirements
### L1 The message
- Behaviour: the text above is the Android/iOS permission text (`app.json` expo-location plugin, both "when in use" and
  "always") and the polling-day explainer shown **before** the phone's own pop-up (`pd.gateWhy`). Hindi and Punjabi translated.
- Acceptance: the polling-day gate shows the text; a fresh install's system dialog (iOS) shows it.

### L2 The app matches the message (owner decisions 1–4)
- Location is asked **only** on the volunteer polling-day page (presence check). Removed:
  1. Issues: no "Use my location"; `issues.lat/lng` dropped from table and API.
  2. Admin map "show where I am"; admin polling-day booth fix "Use my current location" (admins still tap the map or type).
  3. Volunteer Me "Set my booth location" (already refused by the server).
- Acceptance: `requestForegroundPermissionsAsync` / `getCurrentPositionAsync` appear only in `features/pollingDay/tracker.ts`
  (unit test scans the source).

## Out of scope
Changing what polling-day tracking does (spec polling-day). Store listing text (owner updates the Play / App Store forms).

## Change 2026-12-01 (owner, spec whatsapp-mylocation M1)
- Admin Map gets **My location** again (read once per tap, foreground only, never stored or sent), with an in-app message
  before the phone's pop-up. Phone permission text (app.json) becomes: *"ELVOTE uses your location only to verify your
  presence at your assigned polling station on polling day, and to show an admin where they are on the map when they tap My
  location. Your location is not used for routine field activities or advertising purposes."* (new native build needed).
- The volunteer polling-day message (`pd.gateWhy`) is unchanged.
