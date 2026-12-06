# Profile photo + header tap  (REQ H1, P1, P2, P3, B1, B2) · status: P1–P3, B1, B2 WITHDRAWN (owner 2026-12-06: "I don't want profile photo separate"; one leader photo per team is proposed instead). H1 (header tap → Profile) stays. Column dropped by core migration 018.

Owner 2026-12-06: "go [header tap opens own page] and give option to change and view profile picture … in big".
Decisions (owner): 1 only the person themselves can change it (no admin / super-admin path); 2 no photos in the Team list;
3 circle; 4 gallery only (no camera); 5 no "sign out of all devices" button.

## Goal
Everyone can put their own photo on their profile, see it large, and change or remove it. Tapping the person at the top
of the app opens their own page.

## Users & entry points
- Admin: header person (photo + name) → My profile (`/admin/profile`); My profile shows the photo.
- Volunteer: header person → Me (`/me`); Me shows the photo.

## Requirements

### H1 Header tap
- Behaviour: the photo + name area of the header is a button. Admin → My profile; volunteer → Me. Already on that page → nothing.
- Acceptance: Given an admin on the Dashboard, When they tap the photo or name, Then My profile opens. Volunteer → Me.
- Edge: the tap area never covers ☰, bell, language or sync; screen reader says "<name>, <party>, open my profile".

### P1 Change / remove photo (gallery only)
- Behaviour: on My profile (admin) and Me (volunteer), a large round photo (initials when none) with "Change photo"
  → gallery (website: file picker), square crop, compressed by the picker (JPG quality 0.5) → saved (≤ 2 MB). "Remove photo" asks first.
- Acceptance: Given a user with no photo, When they choose a picture, Then it shows in the circle at once and after reopening the app.
- Edge: offline → message "No connection", nothing changes; picture still over 2 MB → "too big, choose a smaller picture"; cancel picker → nothing.

### P2 View large
- Behaviour: tapping the photo (when there is one) opens it full screen on a dark background; ✕ / back / tap closes.

### P3 Where the own photo shows
- My profile / Me (large), the side-menu head (small), the Settings card and header for admins.
- Admin header / Settings card photo: own photo → else candidate photo when the admin is the candidate → else initials.
- Volunteer header: the team candidate (unchanged, spec candidate-first); the volunteer's own photo is on their Me card row.

### B1 Server
- `users.photo_url text` (core migration 017; additive, nullable).
- `POST /v1/me/photo` (multipart `file`, PNG / JPG / WebP by bytes, ≤ 2 MB) → `{ url }`; `DELETE /v1/me/photo` → `{ ok }`.
  Only for the signed-in user (id from the token); no route changes someone else's photo. Audit `profile.photo_set` / `profile.photo_remove`.
- `GET /v1/me` returns `user.photoUrl`. Replacing or removing deletes the old file.

### B2 Privacy
- Photo is personal data: returned only to its owner (`/v1/me`); not in team lists, not to admins (decision 2).
  Files have random 128-bit names (same as banners). Account erasure clears `photo_url` and deletes the file.

## Data / API changes
- core migration `017_user_photo.sql`: `ALTER TABLE users ADD COLUMN IF NOT EXISTS photo_url text`.
- API: POST/DELETE `/v1/me/photo`; `GET /v1/me` → `user.photoUrl`. DATA_MODEL.md, API.md updated.

## Non-functional
- Security: size and type checked by bytes on the server; only the owner. Rate: normal API limits.
- Offline: change needs a connection (clear message); the shown photo is cached with the session.
- Performance: picker compression (JPG 0.5, square crop) before upload; ≤ 2 MB.
- Known gap: no pixel resize on the phone (needs expo-image-manipulator = new APK); large photos are a few hundred KB.
- a11y: photo button label "Profile photo, tap to view"; buttons ≥ 44 pt. i18n: en / hi / pa strings.
- No new native module (expo-image-picker already in APK 11) → ships by OTA.

## Out of scope
Camera, team-list photos, admin or super-admin changing someone's photo, sign out of all devices.
